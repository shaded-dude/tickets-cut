using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Each request is for one public movie gallery. The only parameters are the
// movie number, artwork kind and optional language from that gallery's menu.
internal sealed class GalleryClient : IDisposable {
    private static readonly Regex Request = new Regex(
        @"\A(?<request>[0-9]{1,10}):(?<film>[1-9][0-9]{0,9}):(?<type>poster|logo|backdrop):(?<lang>[a-z]{0,3})\z");
    private static readonly Regex Attribute = new Regex(
        @"\b(?<name>data-(?:image-(?:url|width|height|kind)|language)|id|class)\s*=\s*[""'](?<value>[^""'<>]{0,400})[""']",RegexOptions.IgnoreCase);
    private static readonly Regex Image = new Regex(
        @"\Ahttps://image\.tmdb\.org/t/p/original/[\w-]{5,90}\.(?:jpe?g|png|webp|svg)\z",RegexOptions.IgnoreCase);
    private readonly HttpClient http;
    private readonly Dictionary<string,string> paths=new Dictionary<string,string>();
    private readonly SemaphoreSlim gate = new SemaphoreSlim(1,1);
    private DateTime next = DateTime.MinValue;
    private DateTime retry = DateTime.MinValue;
    internal GalleryClient() {
        http=new HttpClient(new HttpClientHandler {
            AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate,
            AllowAutoRedirect=false,UseCookies=false,UseDefaultCredentials=false
        });
        http.DefaultRequestHeaders.UserAgent.ParseAdd("TicketCut/1.0 (+https://github.com/shaded-dude/ticket-cut)");
        http.Timeout=TimeSpan.FromSeconds(20);
        http.MaxResponseContentBufferSize=16000000;
    }
    public void Dispose() { http.Dispose(); }
    private static Dictionary<string,string> Attributes(string tag) {
        var attrs=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach(Match m in Attribute.Matches(tag))attrs[m.Groups["name"].Value]=WebUtility.HtmlDecode(m.Groups["value"].Value);
        return attrs;
    }
    // Keep only image references and menu counts. No HTML is rendered or stored.
    internal static object Parse(string html,string type,string requested) {
        var rows=new List<object>();
        var languages=new Dictionary<string,int>();
        var seen=new HashSet<string>();
        string active="";
        foreach(Match m in Regex.Matches(html,@"<a\b[^<>]{0,1400}\bid=[""']image_language_([a-z]{2,3})[""'][^<>]{0,600}>",RegexOptions.IgnoreCase)){
            string code=m.Groups[1].Value;
            var end=html.IndexOf("</a>",m.Index,StringComparison.OrdinalIgnoreCase);
            if(end<0||end-m.Index>2100)continue;
            var count=Regex.Match(html.Substring(m.Index,end-m.Index),@"<span[^<>]*>\s*([0-9]{1,6})\s*</span>",RegexOptions.IgnoreCase);
            if(count.Success)languages[code]=int.Parse(count.Groups[1].Value);
            string cls;
            if(Attributes(m.Value).TryGetValue("class",out cls)&&(" "+cls+" ").Contains(" active "))active=code;
        }
        foreach(Match m in Regex.Matches(html,@"<(?:li|article|div)\b[^<>]{0,1800}\bdata-image-url=[^<>]{0,1800}>",RegexOptions.IgnoreCase)){
            var attrs=Attributes(m.Value);
            string url,kind,lang,width,height;
            if(!attrs.TryGetValue("data-image-kind",out kind)||kind!=type||
               !attrs.TryGetValue("data-image-url",out url)||!Image.IsMatch(url)||!seen.Add(url))continue;
            attrs.TryGetValue("data-image-width",out width);
            attrs.TryGetValue("data-image-height",out height);
            if(!attrs.TryGetValue("data-language",out lang)||String.IsNullOrEmpty(lang))lang=active;
            if(active=="xx"||lang=="null")lang="xx";
            rows.Add(new {url,kind,lang,width,height});
        }
        if(active.Length==0)active=requested;
        return new {rows,languages,active,error=rows.Count==0&&languages.Count==0?"empty":""};
    }
    internal async Task<string> Read(string message) {
        var m=Request.Match(message);
        if(!m.Success||!gate.Wait(0))return null;
        string id=m.Groups["film"].Value,type=m.Groups["type"].Value,lang=m.Groups["lang"].Value;
        object data=new {error="offline"};
        try {
            if(DateTime.UtcNow<retry)data=new {error="limited"};
            else{
                var delay=next-DateTime.UtcNow;
                if(delay>TimeSpan.Zero)await Task.Delay(delay).ConfigureAwait(false);
                string path;
                if(!paths.TryGetValue(id+type,out path))path="/movie/"+id+"/images/"+type+"s";
                var query=lang!=""?"?image_language="+lang:"";
                var uri=new Uri("https://www.themoviedb.org"+path+query);
                for(int hop=0;hop<=2;hop++){
                    using(var response=await http.GetAsync(uri).ConfigureAwait(false)){
                        var status=(int)response.StatusCode;
                        if(status>=300&&status<400&&response.Headers.Location!=null){
                            var target=new Uri(uri,response.Headers.Location);
                            if(target.Scheme!="https"||target.Host!="www.themoviedb.org"||!target.IsDefaultPort||
                               target.UserInfo.Length!=0||!Regex.IsMatch(target.AbsolutePath,
                               @"\A/movie/"+id+@"(?:-[^/]+)?/images/"+type+@"s/?\z"))break;
                            paths[id+type]=target.AbsolutePath;
                            uri=new Uri("https://www.themoviedb.org"+target.AbsolutePath+query);continue;
                        }
                        if(status==403||status==429||status==401){
                            var after=response.Headers.RetryAfter;
                            retry=DateTime.UtcNow.AddMinutes(2);
                            if(after!=null&&after.Delta.HasValue&&after.Delta.Value>TimeSpan.FromMinutes(2))retry=DateTime.UtcNow+after.Delta.Value;
                            if(after!=null&&after.Date.HasValue&&after.Date.Value.UtcDateTime>retry)retry=after.Date.Value.UtcDateTime;
                            data=new {error=status==429?"limited":"verification"};
                        }else if(response.IsSuccessStatusCode){
                            var html=await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                            data=Parse(html,type,lang);
                        }else if(status==404)data=new {error="empty"};
                        break;
                    }
                }
            }
        }catch(HttpRequestException){}catch(TaskCanceledException){}catch(IOException){}
        finally{next=DateTime.UtcNow.AddMilliseconds(950);gate.Release();}
        return new JavaScriptSerializer {MaxJsonLength=8000000}.Serialize(new {request=m.Groups["request"].Value,data});
    }
}

internal class Studio : Form {
    internal readonly WebView2 view=new WebView2();
    internal readonly GalleryClient galleries=new GalleryClient();
    private const string Home="https://poster-studio.example/studio.html";
    internal Studio() {
        Text="Poster Studio  •  Ticket Cut";
        WindowState=FormWindowState.Maximized;
        MinimumSize=new Size(860,600);
        BackColor=Color.FromArgb(20,20,22);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;
        Controls.Add(view);
    }
    internal virtual string Profile {
        get {return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Ticket Cut","StudioWebView");}
    }
    internal virtual Task<string> Fetch(string message){return galleries.Read(message);}
    protected override async void OnShown(EventArgs e) {
        base.OnShown(e);
        try {
            var env=await CoreWebView2Environment.CreateAsync(null,Profile);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=true;
            core.Settings.IsStatusBarEnabled=false;
            core.SetVirtualHostNameToFolderMapping("poster-studio.example",Path.Combine(Application.StartupPath,"app"),CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting+=(s,a)=>{if(a.Uri!=Home)a.Cancel=true;};
            core.NewWindowRequested+=(s,a)=>{
                a.Handled=true;
                Uri target;
                if(Uri.TryCreate(a.Uri,UriKind.Absolute,out target)&&target.Scheme=="https"&&target.UserInfo.Length==0){
                    try{Process.Start(new ProcessStartInfo(target.AbsoluteUri){UseShellExecute=true});}catch{}
                }
            };
            core.WebMessageReceived+=async(s,a)=>{
                if(a.Source!=Home)return;
                try{
                    var message=a.TryGetWebMessageAsString();
                    if(message==null||message.Length>240)return;
                    var reply=await Fetch(message);
                    if(reply!=null&&!IsDisposed&&core.Source==Home)core.PostWebMessageAsJson(reply);
                }catch(Exception ex){Debug.WriteLine(ex.Message);}
            };
            core.Navigate(Home);
        }catch(Exception ex){
            MessageBox.Show("Could not open Poster Studio. Keep the app files together and check the Microsoft Edge WebView2 runtime.\n\n"+ex.Message,"Ticket Cut");
            Close();
        }
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        galleries.Dispose();view.Dispose();base.OnFormClosed(e);
    }
    [STAThread] public static void Main(){
        ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Studio());
    }
}

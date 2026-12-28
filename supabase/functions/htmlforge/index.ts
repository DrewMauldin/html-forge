// Supabase Edge Function "htmlforge". Authenticate per document using random capabilities.
// No user session or application secret is sent by the browser.
const hash = async (v:string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,"0")).join("");
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 const allowed=["https://htmlforge.drewsdigest.com","https://html-forge.pages.dev","http://127.0.0.1:4173","null"];
 if(origin && !allowed.includes(origin) && !/^https:\/\/[a-f0-9]{8}\.html-forge\.pages\.dev$/.test(origin))return new Response("Origin denied",{status:403});
 const headers={"Access-Control-Allow-Origin":origin||allowed[0],"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json","X-Content-Type-Options":"nosniff"};
 const respond=(status:number,out:unknown={status})=>new Response(JSON.stringify(out),{status,headers});
 if(req.method==="OPTIONS") return new Response(null,{headers,status:204});
 if(req.method!=="POST"||!req.headers.get("content-type")?.startsWith("application/json"))return respond(405);
 if(Number(req.headers.get("content-length"))>4210000)return respond(413);
 let body;
 try{
   const reader=req.body!.getReader(),decoder=new TextDecoder();
   let raw="",len=0;
   for(;;){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>4210000){await reader.cancel();return respond(413)}raw+=decoder.decode(value,{stream:true})}
   body=JSON.parse(raw+decoder.decode());
 }catch{return respond(400)}
 const {op,doc,read,edit,rev,payload}=body||{};
 const key=(s:unknown)=>typeof s==="string"&&/^[a-zA-Z0-9_-]{43}$/.test(s);
 if(!["load","create","save","delete"].includes(op)||typeof doc!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(doc)||!key(read))return respond(400);
 if((op!=="load"||edit!=null)&&(!key(edit)||edit===read))return respond(403);
 if((op==="save"||op==="delete")&&(!Number.isSafeInteger(rev)||rev<1||rev>2147483647))return respond(400);
 const write=op==="create"||op==="save";
 if(write&&(typeof payload!=="string"||payload.length<40||payload.length>4200000||!/^[a-zA-Z0-9+/]+={0,2}$/.test(payload)))return respond(413);
 try{
   const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
   const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]||"anon";
   const args={op,doc,reader:await hash(read),editor:edit?await hash(edit):null,data:write?payload:null,rev:op==="save"||op==="delete"?rev:null,client:await hash(secret+"|htmlforge|"+new Date().toISOString().slice(0,10)+"|"+ip)};
   const r=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/htmlforge_store",{method:"POST",headers:{apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify(args)});
   if(!r.ok){console.error("htmlforge database response",r.status);return respond(503)}
   const result=await r.json();
   return respond(result.status,result);
 }catch{return respond(503)}
});

const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
try{
if(!env.FIREBASE_WEB_API_KEY||!env.BETA_TESTERS||!env.CUSTOM_SKIN_PRIVATE)return reply(503,{error:'Private beta not configured'});
const auth=request.headers.get('Authorization')||'';if(!auth.startsWith('Bearer '))return reply(401,{error:'Sign in required'});
const token=auth.slice(7);if(token.length>8192)return reply(401,{error:'Invalid session'});
const check=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(env.FIREBASE_WEB_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
if(!check.ok)return reply(401,{error:'Invalid session'});
const user=(await check.json()).users?.[0];if(!user?.localId||!user.emailVerified||user.disabled)return reply(403,{error:'Tester access required'});
const uid=user.localId;if(!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)||await env.BETA_TESTERS.get(uid)!=='approved')return reply(403,{error:'Tester access required'});
const prefix='requests/'+uid+'/';
if(request.method==='GET'){const page=await env.CUSTOM_SKIN_PRIVATE.list({prefix,limit:100});const requests=await Promise.all(page.objects.filter(o=>o.key.endsWith('/request.json')).map(async o=>{const v=await env.CUSTOM_SKIN_PRIVATE.get(o.key);return v?await v.json():null}));return reply(200,{requests:requests.filter(Boolean)});}
if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
if(Number(request.headers.get('Content-Length')||0)>6000000)return reply(413,{error:'Too large'});
if(!request.headers.get('Content-Type')?.startsWith('multipart/form-data'))return reply(415,{error:'Form required'});
const form=await request.formData(),name=form.get('name'),description=form.get('description'),sound=form.get('sound'),art=form.get('art');
if(typeof name!=='string'||!name.trim()||name.length>100||typeof description!=='string'||!description.trim()||description.length>4000||typeof sound!=='string'||sound.length>100)return reply(400,{error:'Invalid request'});
const id=crypto.randomUUID(),key=prefix+id+'/';if(art instanceof File&&art.size){if(art.size>5242880||!['image/png','image/jpeg','image/webp'].includes(art.type))return reply(400,{error:'Invalid artwork'});const bytes=new Uint8Array(await art.arrayBuffer());const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,jpg=bytes[0]===255&&bytes[1]===216,webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';if(!(png&&art.type==='image/png'||jpg&&art.type==='image/jpeg'||webp&&art.type==='image/webp'))return reply(400,{error:'Invalid artwork'});await env.CUSTOM_SKIN_PRIVATE.put(key+'reference',bytes,{httpMetadata:{contentType:art.type}});}
await env.CUSTOM_SKIN_PRIVATE.put(key+'request.json',JSON.stringify({id,name,description,sound,status:'Received',createdAt:new Date().toISOString()}));return reply(201,{id});
}catch{return reply(500,{error:'Private service unavailable'});}
}
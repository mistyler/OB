import { Readable } from 'node:stream';
export function client(handler,cookies={}) {
  return async function request(url,method='GET',data,extraHeaders={}) {
    const encoded=data===undefined?'':JSON.stringify(data);
    const req=Readable.from(encoded?[Buffer.from(encoded)]:[]);req.url=url;req.method=method;req.socket={remoteAddress:'127.0.0.1'};
    req.headers={host:'localhost:3000',...(data!==undefined?{'content-type':'application/json'}:{}),...(cookies.value?{cookie:cookies.value}:{}),...extraHeaders};
    const headers={};let status=200,body;
    const res={setHeader(k,v){headers[k.toLowerCase()]=v;},writeHead(s,h){status=s;for(const [k,v] of Object.entries(h||{}))headers[k.toLowerCase()]=v;},end(value){body=value;}};
    await handler(req,res);if(headers['set-cookie'])cookies.value=headers['set-cookie'].split(';')[0];
    let result;try{result=JSON.parse(String(body));}catch{result=body;}
    return {status,body:result,headers};
  };
}

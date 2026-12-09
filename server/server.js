const http = require('node:http');
const server = http.createServer((req,res) => {
  res.setHeader('Content-Type','application/json');
  if(req.url === '/' || req.url === '/api/health') res.end(JSON.stringify({status:'ok',service:'NEXSHOP',message:'Local development server. Shopping data is stored in your browser.'}));
  else { res.statusCode=404; res.end(JSON.stringify({error:'Not found'})); }
});
server.listen(3001,'127.0.0.1',()=>console.log('NEXSHOP server: http://localhost:3001'));

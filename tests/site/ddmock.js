module.exports=async ctx=>{const c=ctx.page.context();
 await c.route(/ddragon\.leagueoflegends\.com\/api\/versions\.json/,r=>r.fulfill({contentType:'application/json',body:'["15.1.1"]'}));
 await c.route(/ddragon\.leagueoflegends\.com\/cdn\/.*champion\.json/,r=>r.fulfill({contentType:'application/json',path:__dirname+'/ddchamp.json'}));
 await c.route(/ddragon\.leagueoflegends\.com\/cdn\/.*\.png/,r=>r.fulfill({contentType:'image/png',path:__dirname+'/chip.png'}));};

const content=document.getElementById("content"),title=document.getElementById("title");
const badge=(text,type="green")=>`<span class="badge ${type}">${text}</span>`;
const table=(heads,rows)=>`<table class="table"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const rolePermissions={
  "Super Admin":["dashboard","admin","employees"],
  "Restaurant Owner":["dashboard","qr","kitchen","waiter","pos","inventory","tables","employees","expenses","crm","games","admin"],
  "Restaurant Manager":["dashboard","qr","kitchen","waiter","pos","inventory","tables","employees","expenses","crm","games"],
  "Cashier":["pos","waiter","dashboard","tables","crm"],
  "Kitchen Staff":["kitchen"],
  "Waiter":["waiter","qr","pos","tables","crm"],
  "Inventory Manager":["inventory","dashboard","expenses"],
  "Customer":["qr","crm","games"]
};
const defaultViews={
  "Super Admin":"admin",
  "Restaurant Owner":"dashboard",
  "Restaurant Manager":"dashboard",
  "Cashier":"pos",
  "Kitchen Staff":"kitchen",
  "Waiter":"waiter",
  "Inventory Manager":"inventory",
  "Customer":"qr"
};
let currentRole=null;
const tableSession={
  restaurantId:new URLSearchParams(location.search).get("restaurant") || "REST-SPICE-GARDEN",
  branchId:new URLSearchParams(location.search).get("branch") || "BR-CENTRAL",
  tableId:new URLSearchParams(location.search).get("table") || "TABLE-04",
  sessionId:new URLSearchParams(location.search).get("session") || "SESSION-" + Date.now()
};
const menuItems=[
  {id:"PBM",name:"Paneer Butter Masala",category:"Main Course",type:"Veg",price:320,tag:"Bestseller",special:false,description:"Creamy tomato gravy with paneer cubes",available:true,video:false},
  {id:"CBR",name:"Chicken Biryani",category:"Main Course",type:"Non-Veg",price:460,tag:"Chef's Special",special:true,description:"Dum-cooked basmati rice with tender chicken",available:true,video:true},
  {id:"DOS",name:"Masala Dosa",category:"Breakfast",type:"Veg",price:180,tag:"Popular",special:false,description:"Crisp dosa filled with spiced potato",available:true,video:false},
  {id:"BRW",name:"Chocolate Brownie",category:"Dessert",type:"Veg",price:210,tag:"Chef's Special",special:true,description:"Warm chocolate brownie with cocoa sauce",available:true,video:false},
  {id:"LMS",name:"Fresh Lime Soda",category:"Beverages",type:"Veg",price:120,tag:"Bestseller",special:false,description:"Fresh lime soda, sweet or salted",available:true,video:false},
  {id:"PIZ",name:"Farmhouse Pizza",category:"Combos",type:"Veg",price:390,tag:"Combo Offer",special:false,description:"Vegetable pizza with cheese and herbs",available:false,video:true}
];
let qrCart=JSON.parse(localStorage.getItem("restaurantos-cart") || "[]");
let qrOrders=JSON.parse(localStorage.getItem("restaurantos-order-history") || "[]");
let qrFilter="All";
let qrSearch="";
let kdsStation="All Stations";
let kdsStatus="Active";
let kdsSound=true;
let kdsTicketSequence=1048;
let kdsOrders=[
  {id:"#1048",table:"Table 04",status:"NEW",priority:"High",orderTime:"12:28 PM",elapsed:4,station:"Main Kitchen",dishes:[{name:"Paneer Butter Masala",quantity:1,customizations:"Extra sauce, No onion",instructions:"Less spicy"}]},
  {id:"#1047",table:"Table 08",status:"ACCEPTED",priority:"Normal",orderTime:"12:26 PM",elapsed:6,station:"Tandoor",dishes:[{name:"Chicken Tandoori",quantity:2,customizations:"No onion",instructions:"Medium spice"}]},
  {id:"#1046",table:"Table 02",status:"PREPARING",priority:"Urgent",orderTime:"12:20 PM",elapsed:12,station:"Main Kitchen",dishes:[{name:"Masala Dosa",quantity:2,customizations:"Extra cheese",instructions:"Serve hot"}]},
  {id:"#1045",table:"Table 11",status:"READY",priority:"Normal",orderTime:"12:18 PM",elapsed:14,station:"Dessert Counter",dishes:[{name:"Chocolate Brownie",quantity:1,customizations:"Ice cream",instructions:"Sauce on side"}]},
  {id:"#1044",table:"Table 06",status:"PREPARING",priority:"Normal",orderTime:"12:16 PM",elapsed:16,station:"Beverage Counter",dishes:[{name:"Fresh Lime Soda",quantity:3,customizations:"Salted",instructions:"No ice"}]},
  {id:"#1043",table:"Table 09",status:"CANCELLED",priority:"Normal",orderTime:"12:12 PM",elapsed:20,station:"Chinese Kitchen",dishes:[{name:"Veg Noodles",quantity:1,customizations:"No garlic",instructions:"Mild"}]}
];
const views={
dashboard:{title:"Owner Dashboard",html:`<div class="grid grid4">
<div class="card metric"><small>Today sales</small><strong>₹1,42,580</strong><span class="trend">↑12.4%</span></div>
<div class="card metric"><small>Total orders</small><strong>286</strong><span class="trend">AOV ₹498</span></div>
<div class="card metric"><small>Customers</small><strong>1,842</strong><span class="trend">↑8.1%</span></div>
<div class="card metric"><small>Est. profit</small><strong>₹38,420</strong><span class="trend">27% margin</span></div></div>
<div class="card" style="margin-top:16px"><div class="toolbar"><h3>Top dishes</h3><button class="button">Export PDF</button></div>${table(["Dish","Orders","Revenue","Status"],[["Paneer Butter Masala","68","₹21,760",badge("Bestseller")],["Chicken Biryani","54","₹24,840",badge("High revenue")],["Masala Dosa","47","₹10,340",badge("Popular","blue")]])}</div>`},
qr:{title:"Customer QR Ordering",html:`<div class="customer-order-layout">
  <section class="customer-menu">
    <div class="restaurant-banner">
      <div class="restaurant-logo">SG</div>
      <div><strong>Spice Garden</strong><small>Central Branch · Table 04</small></div>
      ${badge("Session active","blue")}
    </div>
    <input id="menuSearch" class="search-input" value="" placeholder="Search dishes">
    <div class="menu-toolbar">
      ${["All","Veg","Non-Veg","Combos"].map(filter=>`<button class="filter-chip ${qrFilter===filter?"active":""}" onclick="setQrFilter('${filter}')">${filter}</button>`).join("")}
    </div>
    <div class="menu" id="customerMenu"></div>
  </section>
  <aside class="customer-cart" id="customerCart"></aside>
</div>
<div class="grid grid3 customer-actions">
  <div class="card"><h3>Table assistance</h3><div class="service-actions">
    <button class="button outline" onclick="sendTableRequest('Waiter assistance')">Call waiter</button>
    <button class="button outline" onclick="sendTableRequest('Water')">Water</button>
    <button class="button outline" onclick="sendTableRequest('Tissues')">Tissues</button>
    <button class="button outline" onclick="sendTableRequest('Plates and cutlery')">Plates & cutlery</button>
  </div></div>
  <div class="card"><h3>Running bill</h3><p class="large-total" id="runningBill">₹0.00</p><button class="button" onclick="requestBill()">Request bill</button></div>
  <div class="card"><h3>Order history</h3><div id="customerOrderHistory"></div></div>
</div>`},
kitchen:{title:"Kitchen Display System",html:`<div class="kds-summary">
  <div class="card metric"><small>Active tickets</small><strong id="kdsActiveCount">0</strong></div>
  <div class="card metric"><small>Delayed orders</small><strong id="kdsDelayedCount">0</strong></div>
  <div class="card metric"><small>Average preparation</small><strong>11.6 min</strong></div>
  <div class="card metric"><small>Ready now</small><strong id="kdsReadyCount">0</strong></div>
</div>
<div class="kds-toolbar card">
  <div class="kds-filters">
    <label>Station <select id="kdsStation" onchange="setKdsStation(this.value)">${["All Stations","Main Kitchen","Tandoor","Chinese Kitchen","Beverage Counter","Dessert Counter"].map(s=>`<option>${s}</option>`).join("")}</select></label>
    <label>Status <select id="kdsStatus" onchange="setKdsStatus(this.value)">${["Active","NEW","ACCEPTED","PREPARING","READY","SERVED","CANCELLED","All"].map(s=>`<option>${s}</option>`).join("")}</select></label>
  </div>
  <div class="kds-actions"><button class="button outline" id="kdsSoundButton" onclick="toggleKdsSound()">Sound On</button><button class="button" onclick="createKdsOrder()">Create demo order</button></div>
</div>
<div id="kdsBoard"></div>
<div class="card kds-performance"><h3>Station performance</h3>${table(["Station","Active","Avg. Time","Delayed"],[["Main Kitchen","2","12 min","0"],["Tandoor","1","9 min","0"],["Chinese Kitchen","0","14 min","0"],["Beverage Counter","1","4 min","0"],["Dessert Counter","1","6 min","0"]])}</div>`},
waiter:{title:"Waiter Application",html:`<div class="grid grid3">${[["01","Occupied","Serve order"],["04","Occupied","Bill requested"],["08","Reserved","7:30 PM"],["10","Available","No guest"],["12","Cleaning","5 minutes"],["15","Occupied","Ready"]].map(t=>`<div class="card"><div class="toolbar"><h3>Table ${t[0]}</h3>${badge(t[1],t[1]==="Available"?"green":t[1]==="Reserved"?"orange":"blue")}</div><p>${t[2]}</p><button class="button">Open table</button></div>`).join("")}</div>`},
pos:{title:"POS & Billing",html:`<div class="grid grid2"><div class="card"><div class="toolbar"><h2>Table 04 · Running bill</h2>${badge("Payment pending","orange")}</div>${table(["Item","Qty","Amount"],[["Paneer Masala","1","₹320"],["Naan","2","₹120"],["Fresh Lime","2","₹240"],["GST 5%","-","₹34"]])}<div class="billRow total"><span>Total</span><span>₹749.70</span></div></div><div class="card"><h3>Payment</h3><div class="billRow"><span>UPI / QR</span><input type="radio" checked></div><div class="billRow"><span>Cash</span><input type="radio"></div><div class="billRow"><span>Card</span><input type="radio"></div><button class="button" style="margin-top:18px;width:100%" onclick="createPayment()">Verify & Complete</button></div></div>`},
inventory:{title:"Inventory & Stock",html:`<div class="grid grid4"><div class="card metric"><small>Stock value</small><strong>₹3.28L</strong></div><div class="card metric"><small>Low stock</small><strong>7</strong></div><div class="card metric"><small>Expiry alerts</small><strong>4</strong></div><div class="card metric"><small>Wastage</small><strong>₹1,250</strong></div></div><div class="card" style="margin-top:16px"><div class="toolbar"><h3>Ingredient stock</h3><button class="button">Add purchase</button></div>${table(["Ingredient","Available","Unit","Status"],[["Chicken","18.5","kg",badge("Adequate")],["Paneer","2.1","kg",badge("Low stock","orange")],["Basmati rice","46","kg",badge("Adequate")],["Cooking oil","8","litres",badge("Adequate")]])}</div>`},
tables:{title:"Tables & Reservations",html:`<div class="toolbar"><h2>Table floor · Central Branch</h2><button class="button">New reservation</button></div><div class="grid grid3">${[["01","Available","2 seats"],["02","Occupied","Order #1042"],["03","Cleaning","Ready in 5 min"],["04","Occupied","Order #1048"],["05","Reserved","Rahul · 7:30 PM"],["06","Available","4 seats"],["07","Temporarily unavailable","Maintenance"],["08","Occupied","Bill requested"],["09","Available","6 seats"]].map(t=>`<div class="card"><div class="toolbar"><h3>Table ${t[0]}</h3>${badge(t[1],t[1]==="Available"?"green":t[1]==="Reserved"?"blue":t[1]==="Occupied"?"orange":"red")}</div><p>${t[2]}</p><button class="button">Manage</button></div>`).join("")}</div>`},
employees:{title:"Staff & Employees",html:`<div class="grid grid4"><div class="card metric"><small>On shift</small><strong>18</strong></div><div class="card metric"><small>Attendance</small><strong>94%</strong></div><div class="card metric"><small>Leave requests</small><strong>3</strong></div><div class="card metric"><small>Salary pending</small><strong>₹82,400</strong></div></div><div class="card" style="margin-top:16px"><div class="toolbar"><h3>Employee activity</h3><button class="button">Add employee</button></div>${table(["Employee","Role","Shift","Attendance","Status"],[["Amit Sharma","Waiter","12 PM - 9 PM","Present",badge("On duty")],["Priya Patel","Cashier","10 AM - 7 PM","Present",badge("On duty")],["Rahul Singh","Kitchen Staff","5 PM - 12 AM","Pending",badge("On leave","orange")],["Neha Gupta","Inventory Manager","9 AM - 6 PM","Present",badge("On duty")]])}</div>`},
expenses:{title:"Expenses & Profit",html:`<div class="grid grid4"><div class="card metric"><small>Actual revenue</small><strong>₹1,42,580</strong></div><div class="card metric"><small>Actual expenses</small><strong>₹64,200</strong></div><div class="card metric"><small>Accounting profit</small><strong>₹78,380</strong><span class="trend">55% margin</span></div><div class="card metric"><small>Estimated profit</small><strong>₹38,420</strong><span class="trend">27% estimate</span></div></div><div class="card" style="margin-top:16px"><div class="toolbar"><h3>Expense register</h3><button class="button">Add expense</button></div>${table(["Expense","Category","Amount","Date","Status"],[["Vegetable supplier","Raw materials","₹12,450","03 Dec",badge("Paid")],["Electricity bill","Utilities","₹8,250","02 Dec",badge("Paid")],["Kitchen maintenance","Maintenance","₹6,800","01 Dec",badge("Pending","orange")],["Staff salary","Payroll","₹36,700","30 Nov",badge("Paid")]])}</div>`},
crm:{title:"Customers, Loyalty & Feedback",html:`<div class="grid grid3"><div class="card"><h3>Customer feedback</h3><p>Food quality: <b>4.7</b> / 5</p><p>Service: <b>4.5</b> / 5</p><p>Cleanliness: <b>4.8</b> / 5</p><textarea class="feedback-input" placeholder="Write a customer complaint or feedback"></textarea><button class="button" style="margin-top:10px" onclick="submitFeedback()">Submit feedback</button></div><div class="card"><h3>Loyalty members</h3><p><b>1,842</b> registered customers</p><p><b>324</b> repeat customers this month</p><p><b>18,240</b> loyalty points issued</p><button class="button">Send approved offer</button></div><div class="card"><h3>Recent feedback</h3>${table(["Customer","Rating","Topic"],[["Rahul M.","5 / 5","Food"],["Anita P.","4 / 5","Service"],["Vijay K.","3 / 5","Wait time"]])}</div></div>`},
games:{title:"Table Games & Engagement",html:`<div class="grid grid4">${[["Tic-Tac-Toe","2 players","2"],["Sudoku","Single player","1"],["Food Quiz","Live quiz","4"],["Memory Match","Kids","3"]].map(game=>`<div class="card"><h3>${game[0]}</h3><p>${game[1]}</p><div class="toolbar"><b>${game[2]}× tables active</b><button class="button" onclick="launchGame('${game[0]}')">Launch</button></div></div>`).join("")}</div><div class="card" style="margin-top:16px"><div class="toolbar"><h3>Leaderboard</h3><button class="button">Reward points</button></div>${table(["Rank","Table","Game","Points"],[["1","Table 06","Food Quiz","1,240"],["2","Table 09","Memory Match","980"],["3","Table 04","Tic-Tac-Toe","760"]])}</div>`},
admin:{title:"Super Admin",html:`<div class="grid grid4"><div class="card metric"><small>Restaurants</small><strong>128</strong></div><div class="card metric"><small>Branches</small><strong>214</strong></div><div class="card metric"><small>Monthly revenue</small><strong>₹18.4L</strong></div><div class="card metric"><small>At risk</small><strong>9</strong></div></div><div class="card" style="margin-top:16px">${table(["Restaurant","Plan","Branches","Status"],[["Spice Garden","Annual","3",badge("Active")],["Cafe Aroma","Monthly","2",badge("Active")],["Royal Dhaba","Trial","1",badge("Trial","orange")],["Green Bowl","Monthly","4",badge("Suspended","red")]])}</div>`}};
function render(name){
  const allowed=rolePermissions[currentRole] || [];
  if(!allowed.includes(name)) name=defaultViews[currentRole];
  const v=views[name];
  title.textContent=v.title;
  content.innerHTML=v.html;
  if(name==="qr") {
    renderCustomerMenu();
    renderCustomerCart();
    renderCustomerHistory();
    const search=document.getElementById("menuSearch");
    if(search) search.addEventListener("input",e=>{qrSearch=e.target.value.trim().toLowerCase();renderCustomerMenu();});
  }
  if(name==="kitchen") {
    renderKds();
  }
  document.querySelectorAll("nav button").forEach(b=>{
    const permitted=allowed.includes(b.dataset.view);
    b.classList.toggle("active",b.dataset.view===name);
    b.style.display=permitted ? "" : "none";
  });
}
function setQrFilter(filter){qrFilter=filter;renderCustomerMenu();document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("active",b.textContent.trim()===filter));}
function routeDishToStation(dishName){
  const name=dishName.toLowerCase();
  if(name.includes("lime")||name.includes("tea")||name.includes("coffee")||name.includes("soda")) return "Beverage Counter";
  if(name.includes("brownie")||name.includes("ice cream")||name.includes("dessert")) return "Dessert Counter";
  if(name.includes("noodle")||name.includes("fried rice")||name.includes("chinese")) return "Chinese Kitchen";
  if(name.includes("tandoori")||name.includes("naan")||name.includes("kebab")) return "Tandoor";
  return "Main Kitchen";
}
function setKdsStation(station){kdsStation=station;renderKds();}
function setKdsStatus(status){kdsStatus=status;renderKds();}
function toggleKdsSound(){
  kdsSound=!kdsSound;
  const button=document.getElementById("kdsSoundButton");
  if(button) button.textContent=kdsSound?"Sound On":"Sound Off";
}
function playKdsAlert(){
  if(!kdsSound) return;
  try{
    const context=new (window.AudioContext||window.webkitAudioContext)();
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    oscillator.frequency.value=880;
    gain.gain.value=.08;
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.start();setTimeout(()=>{oscillator.stop();context.close();},350);
  }catch(error){}
}
function createKdsOrder(){
  kdsTicketSequence++;
  kdsOrders.unshift({
    id:"#"+kdsTicketSequence,
    table:"Table "+(10+Math.floor(Math.random()*5)),
    status:"NEW",
    priority:"High",
    orderTime:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),
    elapsed:0,
    station:"Main Kitchen",
    dishes:[
      {name:"Paneer Butter Masala",quantity:1,customizations:"Extra sauce",instructions:"Less spicy"},
      {name:"Fresh Lime Soda",quantity:2,customizations:"Salted",instructions:"No ice"}
    ]
  });
  playKdsAlert();
  renderKds();
}
function updateKdsStatus(orderId,status){
  const order=kdsOrders.find(o=>o.id===orderId);
  if(!order) return;
  order.status=status;
  if(status==="SERVED") order.priority="Normal";
  renderKds();
}
function setKdsPriority(orderId,priority){
  const order=kdsOrders.find(o=>o.id===orderId);
  if(order) order.priority=priority;
  renderKds();
}
function renderKds(){
  const board=document.getElementById("kdsBoard");
  if(!board) return;
  let visible=kdsOrders.filter(order=>{
    const stationMatch=kdsStation==="All Stations"||order.station===kdsStation;
    const statusMatch=kdsStatus==="All"||kdsStatus==="Active"?kdsStatus==="All"||!["SERVED","CANCELLED"].includes(order.status):order.status===kdsStatus;
    return stationMatch&&statusMatch;
  });
  const active=kdsOrders.filter(o=>!["SERVED","CANCELLED"].includes(o.status));
  document.getElementById("kdsActiveCount").textContent=active.length;
  document.getElementById("kdsDelayedCount").textContent=active.filter(o=>o.elapsed>=15).length;
  document.getElementById("kdsReadyCount").textContent=kdsOrders.filter(o=>o.status==="READY").length;
  const stations=kdsStation==="All Stations"?["Main Kitchen","Tandoor","Chinese Kitchen","Beverage Counter","Dessert Counter"]:[kdsStation];
  board.innerHTML=`<div class="kds-board">${stations.map(station=>{
    const stationOrders=visible.filter(order=>order.station===station);
    return `<section class="kds-station"><div class="kds-station-heading"><h3>${station}</h3>${badge(String(stationOrders.length),"blue")}</div>
      ${stationOrders.length?stationOrders.map(order=>{
        const delayed=order.elapsed>=15;
        const next={
          NEW:"ACCEPTED",
          ACCEPTED:"PREPARING",
          PREPARING:"READY",
          READY:"SERVED"
        }[order.status];
        return `<article class="kds-ticket ${delayed?"delayed":""} ${order.priority==="Urgent"?"urgent":""}">
          <div class="kds-ticket-heading"><div><b>${order.id}</b><small>${order.table}</small></div><select aria-label="Order priority" onchange="setKdsPriority('${order.id}',this.value)"><option ${order.priority==="Normal"?"selected":""}>Normal</option><option ${order.priority==="High"?"selected":""}>High</option><option ${order.priority==="Urgent"?"selected":""}>Urgent</option></select></div>
          ${badge(order.status,order.status==="READY"?"green":order.status==="CANCELLED"?"red":order.status==="NEW"?"orange":"blue")}
          ${order.priority==="Urgent"?badge("URGENT","red"):""}
          ${delayed?badge("DELAYED","red"):""}
          ${order.dishes.map(dish=>`<div class="kds-dish"><div><strong>${dish.name}</strong> ×${dish.quantity}</div><small><b>Station:</b> ${routeDishToStation(dish.name)}</small>${dish.customizations?`<small><b>Customization:</b> ${dish.customizations}</small>`:""}${dish.instructions?`<small><b>Instruction:</b> ${dish.instructions}</small>`:""}</div>`).join("")}
          <div class="kds-ticket-meta"><span>Ordered ${order.orderTime}</span><b class="${delayed?"delayed-time":""}">${order.elapsed} min</b></div>
          <div class="kds-ticket-actions">${next?`<button class="button" onclick="updateKdsStatus('${order.id}','${next}')">${next==="SERVED"?"Mark Served":next}</button>`:""}${order.status!=="CANCELLED"&&order.status!=="SERVED"?`<button class="button outline" onclick="updateKdsStatus('${order.id}','CANCELLED')">Cancel</button>`:""}</div>
        </article>`;
      }).join(""):`<div class="empty-kds">No matching orders</div>`}
    </section>`;
  }).join("")}</div>`;
}
function renderCustomerMenu(){
  const menu=document.getElementById("customerMenu");
  if(!menu) return;
  const visible=menuItems.filter(item=>{
    const matchesSearch=!qrSearch || item.name.toLowerCase().includes(qrSearch) || item.description.toLowerCase().includes(qrSearch);
    const matchesFilter=qrFilter==="All" || (qrFilter==="Combos" ? item.category==="Combos" : item.type===qrFilter);
    return matchesSearch && matchesFilter;
  });
  menu.innerHTML=visible.map(item=>`<article class="dish customer-dish ${item.available?"":"unavailable"}">
    <div class="dish-photo ${item.type==="Veg"?"veg-photo":"nonveg-photo"}">
      <span>${item.name.split(" ").map(w=>w[0]).join("").slice(0,3)}</span>${item.video?'<small class="video-label">Video</small>':""}
    </div>
    <div class="dish-content">
      <div class="dish-heading"><strong>${item.name}</strong>${badge(item.type,item.type==="Veg"?"green":"red")}</div>
      <small>${item.category} · ${item.description}</small>
      ${item.special||item.tag==="Bestseller"?`<div class="dish-tags">${badge(item.special?"Chef's Special":item.tag,item.special?"orange":"blue")}</div>`:""}
      <div class="dish-bottom"><b>₹${item.price.toFixed(2)}</b>${item.available?`<button class="add" onclick="addDish('${item.id}')">+</button>`:`<span class="unavailable-label">Unavailable</span>`}</div>
    </div>
  </article>`).join("");
}
function addDish(itemId){
  const item=menuItems.find(d=>d.id===itemId);
  if(!item || !item.available) return;
  const existing=qrCart.find(d=>d.id===itemId);
  if(existing) existing.quantity++;
  else qrCart.push({...item,quantity:1,spice:"Medium",customizations:[],instructions:""});
  saveCart();
  renderCustomerCart();
}
function changeQuantity(itemId,change){
  const item=qrCart.find(d=>d.id===itemId);
  if(!item) return;
  item.quantity+=change;
  if(item.quantity<=0) qrCart=qrCart.filter(d=>d.id!==itemId);
  saveCart();
  renderCustomerCart();
}
function updateCartItem(itemId,field,value){
  const item=qrCart.find(d=>d.id===itemId);
  if(!item) return;
  item[field]=value;
  saveCart();
}
function toggleCustomization(itemId,value){
  const item=qrCart.find(d=>d.id===itemId);
  if(!item) return;
  item.customizations=item.customizations || [];
  if(item.customizations.includes(value)) item.customizations=item.customizations.filter(v=>v!==value);
  else item.customizations.push(value);
  saveCart();
  renderCustomerCart();
}
function saveCart(){localStorage.setItem("restaurantos-cart",JSON.stringify(qrCart));}
function cartSubtotal(){return qrCart.reduce((sum,item)=>sum+(item.price*item.quantity),0);}
function renderCustomerCart(){
  const cart=document.getElementById("customerCart");
  if(!cart) return;
  const subtotal=cartSubtotal();
  const gst=subtotal*0.05;
  cart.innerHTML=`<div class="toolbar"><h3>Your order</h3>${badge(tableSession.tableId,"blue")}</div>
    ${qrCart.length?qrCart.map(item=>`<div class="cart-item">
      <div class="cart-item-heading"><strong>${item.name}</strong><b>₹${(item.price*item.quantity).toFixed(2)}</b></div>
      <div class="quantity-control"><button onclick="changeQuantity('${item.id}',-1)">−</button><span>${item.quantity}</span><button onclick="changeQuantity('${item.id}',1)">+</button></div>
      <div class="option-row"><label>Spice <select onchange="updateCartItem('${item.id}','spice',this.value)"><option ${item.spice==="Mild"?"selected":""}>Mild</option><option ${item.spice==="Medium"?"selected":""}>Medium</option><option ${item.spice==="Hot"?"selected":""}>Hot</option></select></label></div>
      <div class="custom-options">${["Extra cheese","Extra sauce","No onion","No garlic"].map(option=>`<label><input type="checkbox" ${item.customizations?.includes(option)?"checked":""} onchange="toggleCustomization('${item.id}','${option}')"> ${option}</label>`).join("")}</div>
      <input class="instruction-input" value="${item.instructions||""}" onchange="updateCartItem('${item.id}','instructions',this.value)" placeholder="Special instructions">
    </div>`).join(""):`<div class="empty-cart">No dishes added</div>`}
    <div class="cart-total"><div><span>Subtotal</span><b>₹${subtotal.toFixed(2)}</b></div><div><span>GST 5%</span><b>₹${gst.toFixed(2)}</b></div><div class="grand"><span>Total</span><span>₹${(subtotal+gst).toFixed(2)}</span></div></div>
    <button class="button place-order" ${qrCart.length?"":"disabled"} onclick="placeCustomerOrder()">Place order</button>`;
  const bill=document.getElementById("runningBill");
  if(bill) bill.textContent=`₹${(subtotal+gst).toFixed(2)}`;
}
async function placeCustomerOrder(){
  if(!qrCart.length) return;
  const subtotal=cartSubtotal();
  const r=await api("/api/v1/orders","POST",{
    restaurantId:tableSession.restaurantId,
    branchId:tableSession.branchId,
    tableId:tableSession.tableId,
    sessionId:tableSession.sessionId,
    items:qrCart,
    subtotal,
    gst:subtotal*0.05
  });
  if(r.orderId){
    qrOrders.unshift({orderId:r.orderId,status:"NEW",time:new Date().toLocaleTimeString([],{"hour":"2-digit","minute":"2-digit"}),items:qrCart.map(i=>`${i.name} ×${i.quantity}`),tableId:tableSession.tableId});
    localStorage.setItem("restaurantos-order-history",JSON.stringify(qrOrders));
    qrCart=[];
    saveCart();
    renderCustomerCart();
    renderCustomerHistory();
  }
}
function cancelQrOrder(orderId){
  const order=qrOrders.find(o=>o.orderId===orderId);
  if(!order) return;
  if(order.status==="PREPARING"||order.status==="READY"||order.status==="SERVED"){alert("This order can no longer be cancelled.");return;}
  order.status="CANCELLED";
  localStorage.setItem("restaurantos-order-history",JSON.stringify(qrOrders));
  renderCustomerHistory();
}
function renderCustomerHistory(){
  const history=document.getElementById("customerOrderHistory");
  if(!history) return;
  if(!qrOrders.length){history.innerHTML='<small>No orders yet</small>';return;}
  history.innerHTML=qrOrders.slice(0,4).map(order=>`<div class="order-history-item"><div><b>#${order.orderId.slice(0,8)}</b><small>${order.time}</small></div><span>${order.items.join(", ")}</span>${badge(order.status,order.status==="CANCELLED"?"red":order.status==="READY"?"green":"blue")}${order.status==="NEW"?`<button class="link-button" onclick="cancelQrOrder('${order.orderId}')">Cancel</button>`:""}</div>`).join("");
}
function sendTableRequest(request){alert(request+" request sent to the assigned waiter")}
function requestBill(){alert("Bill requested for "+tableSession.tableId)}
function submitFeedback(){alert("Feedback submitted successfully")}
function launchGame(game){alert(game+" launched for table session")}
async function placeDemoOrder(){const r=await api("/api/v1/orders","POST",{"tableId":"TABLE-04","items":[{"dish":"Paneer Masala","quantity":1}]});if(r.orderId)alert("Order created: "+r.orderId)}
async function createPayment(){const r=await api("/api/v1/payments","POST",{"orderId":"1048","amount":749.70,"method":"UPI"});if(r.paymentId)alert("Payment initiated: "+r.paymentId)}
async function api(path,method,body){const r=await fetch(path,{method,headers:{"Content-Type":"application/json","X-Restaurant-Id":tableSession.restaurantId,"X-Branch-Id":tableSession.branchId,"X-Table-Id":tableSession.tableId,"X-Session-Id":tableSession.sessionId,"X-User-Role":currentRole,"Idempotency-Key":"demo-"+Date.now()},body:JSON.stringify(body)});return r.json()}
const menuToggle=document.getElementById("menuToggle");
const sidebarOverlay=document.getElementById("sidebarOverlay");
function setSidebar(open){
  document.body.classList.toggle("sidebar-open",open);
  menuToggle.setAttribute("aria-expanded",String(open));
  menuToggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
}
menuToggle.addEventListener("click",()=>setSidebar(!document.body.classList.contains("sidebar-open")));
sidebarOverlay.addEventListener("click",()=>setSidebar(false));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape") setSidebar(false);
});
document.getElementById("nav").addEventListener("click",e=>{
  if(e.target.dataset.view){
    render(e.target.dataset.view);
    if(window.matchMedia("(max-width:900px)").matches) setSidebar(false);
  }
});
const roleScreen=document.getElementById("roleScreen");
const app=document.getElementById("app");
document.getElementById("roleOptions").addEventListener("click",e=>{
  const button=e.target.closest("button[data-role]");
  if(!button || !Object.prototype.hasOwnProperty.call(rolePermissions,button.dataset.role)) return;
  currentRole=button.dataset.role;
  document.getElementById("currentRole").textContent=currentRole;
  render(defaultViews[currentRole]);
  roleScreen.hidden=true;
  app.hidden=false;
  window.scrollTo(0,0);
  title.focus();
});
document.getElementById("changeRole").addEventListener("click",()=>{
  setSidebar(false);
  currentRole=null;
  app.hidden=true;
  roleScreen.hidden=false;
  window.scrollTo(0,0);
  document.getElementById("roleHeading").focus();
});
setInterval(()=>{
  if(kdsOrders.some(order=>!["SERVED","CANCELLED"].includes(order.status))){
    kdsOrders.forEach(order=>{
      if(!["SERVED","CANCELLED"].includes(order.status)) order.elapsed++;
    });
    if(document.getElementById("kdsBoard")) renderKds();
  }
},60000);

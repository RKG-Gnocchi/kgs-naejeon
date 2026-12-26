/* 기사단 내전 앱(서비스 워커): 홈 화면 설치 + 푸시 알림 받기.
   페이지 캐시는 하지 않음(항상 최신 사이트). 알림은 Firebase Cloud Messaging(FCM)으로 받음 */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
firebase.initializeApp({apiKey:"AIzaSyAY2nVfKLGqAkE-jUSAgS01QXEtfuf4_RA",authDomain:"rkg-lol.firebaseapp.com",projectId:"rkg-lol",
  storageBucket:"rkg-lol.firebasestorage.app",messagingSenderId:"1092974448237",appId:"1:1092974448237:web:0c5ceac89337ff79457964"});
const messaging=firebase.messaging();
/* 알림 내용은 서버가 webpush.notification 으로 보내면 브라우저가 바로 띄움. 데이터만 온 경우를 위해 직접 띄우기도 함 */
messaging.onBackgroundMessage(p=>{if(p&&p.notification)return;const d=(p&&p.data)||{};if(!d.title)return;
  self.registration.showNotification(d.title,{body:d.body||'',icon:'ico/app-192.png',badge:'ico/app-192.png',tag:d.tag||undefined,data:{url:d.url||'./'}});});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{for(const c of L){if('focus' in c){c.navigate&&c.navigate(url);return c.focus();}}return clients.openWindow(url);}));});
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});

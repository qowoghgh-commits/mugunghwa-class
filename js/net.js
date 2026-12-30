// Firebase connection shared by the teacher and student screens.
(function () {
'use strict';
const NET = window.NET = { uid: null, db: null, offset: 0 };
const cfg = window.FIREBASE_CONFIG || {};
NET.configured = () => !!(cfg.apiKey && cfg.databaseURL && !/^여기|PASTE/i.test(cfg.apiKey));
NET.init = async function () {
  if (!window.firebase) throw new Error('Firebase 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  if (!firebase.apps.length) firebase.initializeApp(cfg);
  NET.db = firebase.database();
  const cred = await firebase.auth().signInAnonymously();
  NET.uid = cred.user.uid;
  NET.db.ref('.info/serverTimeOffset').on('value', (s) => { NET.offset = s.val() || 0; });
  return NET.uid;
};
NET.now = () => Date.now() + NET.offset;
NET.room = (code) => NET.db.ref('rooms/' + code);
NET.TS = () => firebase.database.ServerValue.TIMESTAMP;
NET.errorText = function (e) {
  const m = String((e && (e.code || e.message)) || e);
  if (/PERMISSION_DENIED|permission/i.test(m)) return 'Firebase 규칙에 막혔어요. Realtime Database 규칙을 다시 확인해 주세요.';
  if (/admin-restricted|operation-not-allowed/i.test(m)) return 'Firebase에서 익명 로그인이 꺼져 있어요. Authentication → 로그인 방법 → 익명을 켜 주세요.';
  if (/network/i.test(m)) return '인터넷 연결이 끊겼어요. 연결을 확인하고 다시 시도해 주세요.';
  return '연결 중 문제가 생겼어요: ' + m;
};
})();

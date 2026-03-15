/* ========================= src/hooks/useGymDashboard.js ========================= */
import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { auth, db } from '../config/firebase';
import { doc, getDoc, setDoc, collection, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { theme } from '../theme/theme';

const COLORS = [
  theme.colors.primary, 
  theme.colors.info, 
  theme.colors.purple, 
  theme.colors.warning, 
  theme.colors.danger, 
  '#5AC8FA'
];

const formatDateSafe = (ts) => {
  if (!ts) return new Date().toISOString();
  if (ts.toDate) return ts.toDate().toISOString();
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
};

const getDateKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
};

const generateSessionId = (gymId, dayName, time, activity) => {
  const cleanStr = (str) => (str || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return `${cleanStr(gymId)}_${cleanStr(dayName)}_${cleanStr(time)}_${cleanStr(activity)}`;
};

export const useGymDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [gymData, setGymData] = useState(null);
  const [todaySessions, setTodaySessions] = useState([]);
  const [todayBookings, setTodayBookings] = useState([]);
  const [affluenceForecast, setAffluenceForecast] = useState({});
  const [attendances, setAttendances] = useState([]);
  const [activeMembersCount, setActiveMembersCount] = useState({});
  
  const [pendingRequests, setPendingRequests] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [unreadChats, setUnreadChats] = useState([]);

  const [favorites, setFavorites] = useState([]);
  const [gymOffers, setGymOffers] = useState([]);
  const [gymMerchCatalog, setGymMerchCatalog] = useState([]);

  const [revenueData, setRevenueData] = useState([]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [merchData, setMerchData] = useState([]);
  const [reviewsData, setReviewsData] = useState([]);
  const [visibilityData, setVisibilityData] = useState([]);
  const [socialsData, setSocialsData] = useState([]);

  const daysMap = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const todayName = daysMap[new Date().getDay()];

  // 1. AUTO-RÉPARATION DU COMPTE & CONFIGURATION GYM
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    let unsubGym = onSnapshot(doc(db, 'gyms', user.uid), async (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setGymData(data);
        setFavorites(data.favorites || []);
        setGymMerchCatalog(data.merch || []);

        const offersList = [
          ...(data.offers || []).map((o, i) => ({ id: o.name, name: o.name, color: COLORS[i % COLORS.length] })),
          ...(data.coachingOffers || []).map((c, i) => ({ id: c.name, name: c.name, color: COLORS[(i + 3) % COLORS.length] })),
        ];
        setGymOffers(offersList);

        let classSessions = [];
        if (data.offers && Array.isArray(data.offers)) {
          data.offers.forEach((offer) => {
            if (offer.planning && Array.isArray(offer.planning)) {
              offer.planning.forEach((p) => {
                if (p.day === todayName) {
                  classSessions.push({ 
                    ...p, 
                    id: p.id || generateSessionId(user.uid, p.day, p.startTime, p.activity), 
                    sourceOffer: offer.name, 
                    type: 'class' 
                  });
                }
              });
            }
          });
        }
        setTodaySessions((prev) => {
          const coachings = prev.filter((s) => s.type === 'coaching');
          return [...classSessions, ...coachings].sort((a, b) => a.startTime.localeCompare(b.startTime));
        });
        setLoading(false);
      } else {
        try {
          await setDoc(doc(db, 'gyms', user.uid), { 
            gymName: 'Ma Nouvelle Salle', 
            createdAt: serverTimestamp(), 
            offers: [], 
            coaches: [], 
            members: [], 
            favorites: ['revenue', 'attendance'], 
            pushToken: null 
          });
        } catch (err) { 
          Alert.alert('Erreur critique', 'Impossible de créer votre espace salle.'); 
        }
      }
    });

    return () => unsubGym();
  }, [todayName]);

  // 2. DASHBOARDS DATA (Revenus, Assiduité, Merch, Avis, Réseaux, Visibilité)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    const sanitizeId = (str) => (str ? str.replace(/[^a-zA-Z0-9]/g, '') : 'unknown');

    const unsubRevenue = onSnapshot(collection(db, 'gyms', user.uid, 'members'), (snap) => {
      const revList = [];
      const visAcq = [];
      snap.docs.forEach((doc) => {
        const m = doc.data();
        const date = m.joinedAt || new Date().toISOString();
        let price = 0; let name = 'Standard'; let type = 'memberships';
        if (m.offer && typeof m.offer === 'object') {
          name = m.offer.name || 'Inconnu';
          if (m.offer.prices) price = parseFloat(m.offer.prices.month || 0);
          else if (m.offer.price) { price = parseFloat(m.offer.price); type = 'coaching'; }
        }
        if (price > 0) {
          const tId = `auto_offer_${sanitizeId(name)}`;
          const ex = revList.find((t) => t.id === tId);
          if (ex) { ex.currentValue += price; ex.entries.push({ value: price, date }); }
          else revList.push({ id: tId, name, currentValue: price, type, category: 'monthly', entries: [{ value: price, date }], color: theme.colors.primary });
        }
        visAcq.push({ value: 1, date: formatDateSafe(m.joinedAt), id: doc.id });
      });
      setRevenueData((prev) => [...prev.filter((t) => t.type === 'merch_global'), ...revList]);
      setVisibilityData((prev) => [...prev.filter((t) => t.type !== 'acquisition'), { id: 'auto_vis_acq', name: 'Nouveaux Inscrits', type: 'acquisition', currentValue: visAcq.length, target: 50, entries: visAcq, isAuto: true, color: theme.colors.primary }]);
    });

    const unsubMerch = onSnapshot(query(collection(db, 'merchReservations'), where('gymId', '==', user.uid)), (snap) => {
        const mList = []; let totalMerchVal = 0; const globalMerchEntries = [];
        snap.docs.forEach((doc) => {
          const o = doc.data();
          const total = (parseFloat(o.price) || 0) * (parseInt(o.quantity) || 1);
          const date = o.createdAt || new Date().toISOString();
          const tId = `auto_merch_${sanitizeId(o.itemName)}`;
          const ex = mList.find((t) => t.id === tId);
          if (ex) { ex.currentValue += total; ex.quantitySold += parseInt(o.quantity) || 1; ex.entries.push({ value: total, date }); }
          else mList.push({ id: tId, name: o.itemName, currentValue: total, quantitySold: parseInt(o.quantity) || 1, type: 'clothing', category: 'clothing', color: theme.colors.purple, entries: [{ value: total, date }] });
          totalMerchVal += total; globalMerchEntries.push({ value: total, date });
        });
        setMerchData(mList);
        setRevenueData((prev) => {
          const noMerch = prev.filter((t) => t.type !== 'merch_global');
          return totalMerchVal > 0 ? [...noMerch, { id: 'auto_global_merch_revenue', name: 'Revenus Merch', currentValue: totalMerchVal, target: 500, type: 'merch_global', category: 'monthly', color: theme.colors.purple, isAuto: true, entries: globalMerchEntries }] : noMerch;
        });
      });

    const unsubAtt = onSnapshot(collection(db, 'gyms', user.uid, 'attendances'), (snap) => {
      const entries = snap.docs.map((d) => ({ id: d.id, ...d.data(), date: formatDateSafe(d.data().timestamp || d.data().date) }));
      const pres = entries.filter((e) => e.status === 'present' || e.status === 'late').map((e) => ({ value: 1, date: e.date, id: e.id }));
      const late = entries.filter((e) => e.status === 'late').map((e) => ({ value: 1, date: e.date, id: e.id }));
      const abs = entries.filter((e) => e.status === 'absent').map((e) => ({ value: 1, date: e.date, id: e.id }));
      setAttendanceData([
        { id: 'auto_att_presence', name: 'Présence', type: 'presence', currentValue: pres.length, entries: pres, color: theme.colors.primary },
        { id: 'auto_att_late', name: 'Retards', type: 'lateness', currentValue: late.length, entries: late, color: theme.colors.warning },
        { id: 'auto_att_absence', name: 'Absences', type: 'absence', currentValue: abs.length, entries: abs, color: theme.colors.danger },
      ]);
    });

    const unsubRev = onSnapshot(collection(db, 'gyms', user.uid, 'reviews'), (snap) => {
      const clubData = snap.docs.map((d) => ({ id: d.id, value: Number(d.data().rating) || 0, date: formatDateSafe(d.data().createdAt), type: 'club' }));
      const avgClub = clubData.length > 0 ? (clubData.reduce((a, b) => a + b.value, 0) / clubData.length).toFixed(1) : 0;
      setReviewsData([{ id: 'auto_reviews_club', name: 'Réputation Club', type: 'club', currentValue: avgClub, entries: clubData, color: theme.colors.primary }]);
    });

    const unsubSoc = onSnapshot(collection(db, 'gyms', user.uid, 'posts'), (snap) => {
      let l = [], c = [], p = [];
      snap.docs.forEach((d) => {
        const dt = formatDateSafe(d.data().createdAt); const post = d.data();
        if (post.likes) l.push(...post.likes.map(() => ({ value: 1, date: dt })));
        if (post.commentCount) for (let k = 0; k < post.commentCount; k++) c.push({ value: 1, date: dt });
        p.push({ value: 1, date: dt });
      });
      setSocialsData([
        { id: 'auto_soc_likes', name: "J'aime", type: 'likes', currentValue: l.length, entries: l, color: theme.colors.danger },
        { id: 'auto_soc_comments', name: 'Commentaires', type: 'comments', currentValue: c.length, entries: c, color: theme.colors.purple },
        { id: 'auto_soc_posts', name: 'Publications', type: 'views', currentValue: p.length, entries: p, color: theme.colors.info },
      ]);
    });

    const unsubVis = onSnapshot(collection(db, 'gyms', user.uid, 'interactions'), (snap) => {
      const data = snap.docs.map((d) => d.data());
      const traffic = data.filter((i) => i.type === 'view').map((i) => ({ value: 1, date: formatDateSafe(i.date) }));
      const engagement = data.filter((i) => i.type === 'tab_click').map((i) => ({ value: 1, date: formatDateSafe(i.date), category: i.details?.tab }));
      setVisibilityData((prev) => {
        const acq = prev.find((t) => t.type === 'acquisition');
        const res = [
          { id: 'auto_vis_traffic', name: 'Vues Profil', type: 'traffic', currentValue: traffic.length, entries: traffic, color: theme.colors.info },
          { id: 'auto_vis_engagement', name: 'Clics', type: 'engagement', currentValue: engagement.length, entries: engagement, color: theme.colors.purple },
        ];
        if (acq) res.push(acq);
        return res;
      });
    });

    return () => { unsubRevenue(); unsubMerch(); unsubAtt(); unsubRev(); unsubSoc(); unsubVis(); };
  }, []);

  // 3. REQUÊTES ACTIONS & OPÉRATIONNELLES (Adhésions, Commandes, Chats, Affluence, Réservations)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubReq = onSnapshot(query(collection(db, 'gyms', user.uid, 'members'), where('status', '==', 'pending')), async (sn) => {
      const r = [];
      for (const d of sn.docs) {
        let userData = {};
        try { const uSnap = await getDoc(doc(db, 'users', d.data().userId)); if (uSnap.exists()) userData = uSnap.data(); } catch (e) {}
        r.push({ id: d.id, ...d.data(), userData });
      }
      setPendingRequests(r);
    });

    const unsubOrd = onSnapshot(query(collection(db, 'merchReservations'), where('gymId', '==', user.uid), where('status', '==', 'pending')), async (sn) => {
      const ordersList = await Promise.all(sn.docs.map(async (d) => {
        const data = d.data(); let userData = { firstName: data.userName || 'Client' }; let userPhoto = null;
        if (data.userId) { try { const uSnap = await getDoc(doc(db, 'users', data.userId)); if (uSnap.exists()) { userData = uSnap.data(); userPhoto = userData.photoURL; } } catch (e) {} }
        return { id: d.id, ...data, userData, userName: `${userData.firstName} ${userData.lastName || ''}`.trim(), userPhoto };
      }));
      setPendingOrders(ordersList);
    });

    const unsubChats = onSnapshot(query(collection(db, 'chats'), where('lastMessage.read', '==', false)), async (sn) => {
      const chats = await Promise.all(sn.docs.map(async (d) => {
        const data = d.data();
        if (d.id.startsWith(user.uid) && data.lastMessage?.senderId !== user.uid) {
          const studentId = d.id.split('_')[1]; let userName = 'Utilisateur'; let userPhoto = null;
          try { const uSnap = await getDoc(doc(db, 'users', studentId)); if (uSnap.exists()) { const uData = uSnap.data(); userName = `${uData.firstName} ${uData.lastName || ''}`.trim(); userPhoto = uData.photoURL; } } catch (e) {}
          return { id: d.id, userId: studentId, userName, userPhoto, lastMessage: data.lastMessage?.text };
        }
        return null;
      }));
      setUnreadChats(chats.filter((c) => c !== null));
    });

    const todayDate = new Date().toISOString().split('T')[0];
    const unsubAff = onSnapshot(query(collection(db, 'affluence'), where('gymId', '==', user.uid), where('date', '==', todayDate)), (sn) => {
        const counts = {}; sn.docs.forEach((d) => { const slot = d.data().slot; if (slot) counts[slot] = (counts[slot] || 0) + 1; });
        setAffluenceForecast({ ...counts });
      });

    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const unsubBook = onSnapshot(query(collection(db, 'bookings'), where('gymId', '==', user.uid), where('startTime', '>=', startOfDay.toISOString())), (sn) => {
        setTodayBookings(sn.docs.map((d) => d.data()).sort((a, b) => a.startTime.localeCompare(b.startTime)));
        setLoading(false);
      });

    const todayKey = getDateKey();
    const unsubAttLocal = onSnapshot(query(collection(db, 'gyms', user.uid, 'attendances'), where('date', '==', todayKey)), async (sn) => {
      const attList = await Promise.all(sn.docs.map(async (d) => {
        const data = d.data(); let userName = data.userName || 'Élève'; let userPhoto = null;
        if (data.userId && !data.userName) { try { const uSnap = await getDoc(doc(db, 'users', data.userId)); if (uSnap.exists()) { const uData = uSnap.data(); userName = `${uData.firstName} ${uData.lastName || ''}`.trim(); userPhoto = uData.photoURL; } } catch (e) {} }
        return { id: d.id, ...data, userName, userPhoto };
      }));
      setAttendances(attList);
    });

    return () => { unsubReq(); unsubOrd(); unsubChats(); unsubAff(); unsubBook(); unsubAttLocal(); };
  }, []);

  return {
    loading, gymData, todaySessions, todayBookings, affluenceForecast, attendances, activeMembersCount,
    pendingRequests, pendingOrders, unreadChats, favorites, gymOffers, gymMerchCatalog,
    revenueData, attendanceData, merchData, reviewsData, visibilityData, socialsData, todayName
  };
};
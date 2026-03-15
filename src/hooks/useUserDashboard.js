/* ========================= src/hooks/useUserDashboard.js ========================= */
import { useState, useEffect } from 'react';
import { auth, db } from '../config/firebase';
import { collection, query, where, onSnapshot, doc, getDoc, getDocs } from 'firebase/firestore';
import { getUserProfile, getUserMemberships } from '../services/userService';

const addMinutesToTime = (time, duration) => {
  if (!time || !duration) return time;
  const [h, m] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m + parseInt(duration), 0, 0);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getTodayFormatted = () => {
  const d = new Date();
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  return `${day}/${month}`;
};

export const useUserDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [myGyms, setMyGyms] = useState([]);
  const [allEvents, setAllEvents] = useState([]);
  
  const [classSessions, setClassSessions] = useState([]);
  const [bookingSessions, setBookingSessions] = useState([]);
  const [coachingSessions, setCoachingSessions] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const unsubscribers = [];

    const fetchData = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;

        const profile = await getUserProfile(user.uid);
        if (isMounted) setUserProfile(profile);

        const memberships = await getUserMemberships(user.uid);
        if (isMounted) setMyGyms(memberships);

        const todayStr = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][new Date().getDay()];
        let loadedClasses = [];

        for (const membership of memberships) {
          const gymDoc = await getDoc(doc(db, 'gyms', membership.gymId));
          if (gymDoc.exists()) {
            const gymData = gymDoc.data();
            let allGymSessions = [];
            if (gymData.offers) {
              gymData.offers.forEach((offer) => {
                if (offer.planning) {
                  offer.planning.forEach((p) => allGymSessions.push({ ...p, sourceOffer: offer.name }));
                }
              });
            }
            let relevantSessions = (membership.offerName && membership.offerName !== 'Aucune')
                ? allGymSessions.filter((s) => s.sourceOffer === membership.offerName)
                : allGymSessions;

            const todaySessions = relevantSessions.filter((s) => s.day === todayStr);
            const formatted = todaySessions.map((s, idx) => ({
              id: `${membership.gymId}_${s.startTime}_${idx}`,
              title: s.activity,
              location: gymData.gymName,
              time: s.startTime,
              endTime: s.endTime,
              status: 'upcoming',
              details: `Inclus dans : ${s.sourceOffer}`,
              type: 'class',
              gymId: membership.gymId,
              coaches: Array.isArray(s.coaches) ? s.coaches : s.coach ? [s.coach] : [],
            }));
            loadedClasses = [...loadedClasses, ...formatted];
          }
        }
        if (isMounted) setClassSessions(loadedClasses);

        for (const m of memberships) {
          const memberQuery = query(collection(db, 'gyms', m.gymId, 'members'), where('userId', '==', user.uid));
          const memberSnap = await getDocs(memberQuery);

          if (!memberSnap.empty) {
            const memberDocId = memberSnap.docs[0].id;
            const coachingRef = collection(db, 'gyms', m.gymId, 'members', memberDocId, 'coaching_sessions');

            const unsubCoach = onSnapshot(coachingRef, (snapshot) => {
              if (!isMounted) return;
              const todayDateStr = getTodayFormatted();
              const sessions = snapshot.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((s) => s.status === 'proposed' || (s.date === todayDateStr && s.status === 'confirmed'))
                .map((s) => ({
                  id: `coaching_${s.id}`, realId: s.id, title: 'Coaching Privé', location: m.gymName,
                  time: s.time, endTime: addMinutesToTime(s.time, s.duration), status: s.status,
                  details: `Séance le ${s.date} (${s.duration} min). ${s.status === 'proposed' ? 'En attente de votre réponse.' : 'Confirmé.'}`,
                  type: 'coaching', gymId: m.gymId, memberDocId: memberDocId, coach: 'Coach Privé',
                  isActionRequired: s.status === 'proposed',
                }));

              setCoachingSessions((prev) => {
                const others = prev.filter((item) => item.gymId !== m.gymId);
                return [...others, ...sessions];
              });
            });
            unsubscribers.push(unsubCoach);
          }
        }

        const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
        const qBookings = query(
          collection(db, 'bookings'), where('userId', '==', user.uid),
          where('startTime', '>=', startOfDay.toISOString()), where('startTime', '<=', endOfDay.toISOString())
        );

        const unsubBook = onSnapshot(qBookings, async (snap) => {
          if (!isMounted) return;
          const bookings = await Promise.all(
            snap.docs.map(async (d) => {
              const b = d.data();
              const gDoc = await getDoc(doc(db, 'gyms', b.gymId));
              const gName = gDoc.exists() ? gDoc.data().gymName : 'Ma Salle';
              return {
                id: `book_${d.id}`, title: `Terrain ${b.courtNumber}`, location: gName,
                time: new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                endTime: new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                status: 'confirmed', details: 'Réservation terrain validée', type: 'booking',
              };
            })
          );
          setBookingSessions(bookings);
        });
        unsubscribers.push(unsubBook);

      } catch (error) {
        console.error('Erreur UseUserDashboard:', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
      unsubscribers.forEach((u) => u());
    };
  }, []);

  useEffect(() => {
    const merged = [...classSessions, ...bookingSessions, ...coachingSessions];
    merged.sort((a, b) => {
      if (a.isActionRequired && !b.isActionRequired) return -1;
      if (!a.isActionRequired && b.isActionRequired) return 1;
      return a.time.localeCompare(b.time);
    });
    setAllEvents(merged);
  }, [classSessions, bookingSessions, coachingSessions]);

  return { loading, userProfile, myGyms, allEvents };
};
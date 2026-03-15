/* ========================= src/utils/notificationHelper.js ========================= */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

export const sendPushNotification = async (expoPushToken, title, body, data = {}) => {
  if (!expoPushToken) return;

  const message = {
    to: expoPushToken,
    sound: 'default',
    title: title,
    body: body,
    data: data,
  };

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error('Erreur technique envoi notif:', error);
  }
};

export const notifyGym = async (gymId, title, body, data = {}) => {
  if (!gymId) return;

  try {
    const gymDoc = await getDoc(doc(db, 'gyms', gymId));

    if (gymDoc.exists()) {
      const gymData = gymDoc.data();
      const token = gymData.pushToken;

      // Récupération des réglages (activés par défaut si pas encore configurés)
      const settings = gymData.notificationSettings || {
        newMember: true,
        messages: true,
        attendance: true,
      };

      let shouldSend = true;

      // --- LOGIQUE DE FILTRAGE INTELLIGENTE ---

      // 1. Nouveaux Membres (Adhésions)
      if (
        title.toLowerCase().includes('membre') ||
        data.screen === 'GymMembers' ||
        data.screen === 'students'
      ) {
        if (settings.newMember === false) shouldSend = false;
      }

      // 2. Messages (Chat)
      else if (title.toLowerCase().includes('message') || data.screen === 'Chat') {
        if (settings.messages === false) shouldSend = false;
      }

      // 3. Présences / Coaching (Dashboard)
      else if (
        title.includes('Présence') ||
        title.includes('Confirmé') ||
        title.includes('Absence') ||
        title.includes('Annulation') ||
        data.screen === 'Dashboard'
      ) {
        if (settings.attendance === false) shouldSend = false;
      }

      // Envoi si autorisé et token présent
      if (token && shouldSend) {
        await sendPushNotification(token, title, body, data);
        console.log(`🔔 Notif envoyée à la salle ${gymId} : ${title}`);
      } else {
        if (!token) console.log(`⚠️ Pas de token pour ${gymId}`);
        else console.log(`🔕 Notif "${title}" bloquée par les préférences.`);
      }
    }
  } catch (e) {
    console.error('Erreur notifyGym:', e);
  }
};

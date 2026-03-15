/* ========================= src/services/gymFeedService.js ========================= */
import { doc, updateDoc, arrayUnion, arrayRemove, deleteDoc, addDoc, collection, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { uploadImageToFirebase } from '../utils/uploadHelper';

export const togglePostLike = async (gymId, postId, userId, isLiked) => {
  const postRef = doc(db, 'gyms', gymId, 'posts', postId);
  if (isLiked) {
    await updateDoc(postRef, { likes: arrayRemove(userId) });
  } else {
    await updateDoc(postRef, { likes: arrayUnion(userId) });
  }
};

export const deletePost = async (gymId, postId) => {
  await deleteDoc(doc(db, 'gyms', gymId, 'posts', postId));
};

export const toggleEventParticipation = async (gymId, postId, userId, isParticipating) => {
  const postRef = doc(db, 'gyms', gymId, 'posts', postId);
  if (isParticipating) {
    await updateDoc(postRef, { participants: arrayRemove(userId) });
  } else {
    await updateDoc(postRef, { participants: arrayUnion(userId) });
  }
};

export const markNotificationsAsRead = async (gymId, sections) => {
  const batch = writeBatch(db);
  let count = 0;
  sections.forEach((section) => {
    section.data.forEach((n) => {
      if (!n.read) {
        const ref = doc(db, 'gyms', gymId, 'notifications', n.id);
        batch.update(ref, { read: true });
        count++;
      }
    });
  });
  if (count > 0) await batch.commit();
};

export const createNewPost = async (gymId, postData, mediaFile) => {
  let mediaUrl = null;
  let mediaType = 'image';

  // Utilisation centralisée de l'upload cloud sécurisé !
  if (mediaFile) {
    mediaType = mediaFile.type === 'video' ? 'video' : 'image';
    mediaUrl = await uploadImageToFirebase(mediaFile.uri, 'posts');
  }

  const finalData = {
    ...postData,
    mediaUrl,
    mediaType,
    createdAt: serverTimestamp(),
    gymId,
    likes: [],
    commentCount: 0,
  };

  await addDoc(collection(db, 'gyms', gymId, 'posts'), finalData);
};
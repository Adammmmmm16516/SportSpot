/* ========================= src/utils/uploadHelper.js ========================= */
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth } from '../config/firebase';

const storage = getStorage();

/**
 * Upload un fichier (image ou document) vers Firebase Storage
 * @param {string} fileUri - L'URI locale du fichier sur le téléphone
 * @param {string} folder - Le nom du dossier cible (ex: 'logos', 'merch', 'documents')
 * @returns {Promise<string>} - L'URL publique de téléchargement du fichier
 */
export const uploadImageToFirebase = async (fileUri, folder = 'misc') => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Utilisateur non authentifié pour l'upload.");

    // 1. Récupérer le fichier local et le transformer en Blob (format binaire requis par Firebase)
    const response = await fetch(fileUri);
    const blob = await response.blob();

    // 2. Générer un nom de fichier unique
    const filename = `${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const extension = fileUri.split('.').pop() || 'jpg';
    
    // 3. Créer la référence dans le Cloud Firebase
    // Structure propre : folder / userId / filename.extension
    const storageRef = ref(storage, `${folder}/${user.uid}/${filename}.${extension}`);

    // 4. Envoyer le Blob vers Firebase Storage
    await uploadBytes(storageRef, blob);

    // 5. Récupérer et retourner l'URL publique
    const downloadURL = await getDownloadURL(storageRef);
    
    return downloadURL;
    
  } catch (error) {
    console.error("Erreur lors de l'upload cloud :", error);
    throw new Error("L'upload vers le cloud a échoué.");
  }
};
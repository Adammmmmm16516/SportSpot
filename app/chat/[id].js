/* ========================= app/chat/[id].js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Send } from 'lucide-react-native';
import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { auth, db } from '../../src/config/firebase';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  writeBatch,
  getDoc,
  doc,
  setDoc,
} from 'firebase/firestore';

// IMPORT NOTIF
import { notifyGym } from '../../src/utils/notificationHelper';

export default function ChatScreen() {
  const { id, userName } = useLocalSearchParams();
  const router = useRouter();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const flatListRef = useRef();

  // 1. Écouter les messages
  useEffect(() => {
    if (!id) return;
    const user = auth.currentUser;
    const msgsRef = collection(db, 'chats', id, 'messages');
    const q = query(msgsRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = [];
      const unreadDocs = [];

      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        list.push({ id: doc.id, ...data });

        if (data.senderId !== user.uid && !data.read) {
          unreadDocs.push(doc.ref);
        }
      });

      setMessages(list);
      setLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 200);

      // Marquer comme lus
      if (unreadDocs.length > 0) {
        const batch = writeBatch(db);
        unreadDocs.forEach((ref) => batch.update(ref, { read: true }));
        // Mettre aussi à jour le dernier message du chat parent pour dire "lu"
        batch.update(doc(db, 'chats', id), { 'lastMessage.read': true });
        batch.commit().catch((err) => console.log('Erreur lecture messages :', err));
      }
    });

    return () => unsubscribe();
  }, [id]);

  const sendMessage = async () => {
    if (!inputText.trim()) return;
    const textToSend = inputText.trim();
    setInputText('');

    const user = auth.currentUser;
    const timestamp = serverTimestamp();

    try {
      // 1. Sauvegarde du message dans la sous-collection
      const msgsRef = collection(db, 'chats', id, 'messages');
      await addDoc(msgsRef, {
        text: textToSend,
        senderId: user.uid,
        read: false,
        createdAt: timestamp,
      });

      // 2. 🔥 MISE À JOUR CRITIQUE DU DOCUMENT PARENT (POUR LE DASHBOARD)
      // C'est ce qui permet à index.js de détecter le nouveau message
      await setDoc(
        doc(db, 'chats', id),
        {
          lastMessage: {
            text: textToSend,
            senderId: user.uid,
            read: false,
            createdAt: timestamp,
          },
          updatedAt: timestamp,
          // On s'assure que les IDs des participants sont présents pour les requêtes
          participantsIds: id.split('_'),
        },
        { merge: true }
      );

      // 3. Notification (inchangé)
      let gymIdToSend = null;
      if (id && id.includes('_')) {
        gymIdToSend = id.split('_')[0];
      }

      if (gymIdToSend && gymIdToSend !== user.uid) {
        // Ne pas se notifier soi-même si c'est la salle qui répond
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const myName = userDoc.exists() ? userDoc.data().firstName : 'Un élève';

        await notifyGym(gymIdToSend, `Nouveau message de ${myName} 💬`, textToSend, {
          screen: 'Chat',
          chatId: id,
        });
      }
    } catch (e) {
      console.error('Error sending message:', e);
    }
  };

  const renderMessage = ({ item }) => {
    const isMe = item.senderId === auth.currentUser.uid;
    return (
      <View style={[styles.messageRow, isMe ? styles.myMessageRow : styles.theirMessageRow]}>
        <View style={[styles.bubble, isMe ? styles.myBubble : styles.theirBubble]}>
          <Text style={[styles.messageText, isMe ? styles.myText : styles.theirText]}>
            {item.text}
          </Text>
        </View>
        <Text style={styles.timeText}>
          {item.createdAt?.toDate
            ? item.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : ''}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#050505', '#121212', '#1E1E1E']}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={styles.headerWrapper}>
        <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={['top']}>
          <View style={styles.headerContent}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <ArrowLeft color="#FFF" size={24} />
            </TouchableOpacity>
            <View style={styles.headerInfo}>
              <Text style={styles.userName}>{userName || 'Discussion'}</Text>
              <View style={styles.onlineStatus}>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>En ligne</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </View>

      <View style={{ flex: 1 }}>
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator color="#34C759" size="large" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <BlurView intensity={80} tint="dark" style={styles.blurInputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Écrivez votre message..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={inputText}
              onChangeText={setInputText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, { opacity: inputText.trim() ? 1 : 0.5 }]}
              onPress={sendMessage}
              disabled={!inputText.trim()}
            >
              <Send size={20} color="#000" />
            </TouchableOpacity>
          </View>
        </BlurView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  headerWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerInfo: { marginLeft: 10 },
  userName: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  onlineStatus: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34C759' },
  onlineText: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 20, paddingTop: 150, paddingBottom: 100 },
  messageRow: { marginBottom: 16, maxWidth: '80%' },
  myMessageRow: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  theirMessageRow: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { padding: 14, borderRadius: 20 },
  myBubble: { backgroundColor: '#34C759', borderBottomRightRadius: 4 },
  theirBubble: { backgroundColor: '#1C1C1E', borderBottomLeftRadius: 4 },
  messageText: { fontSize: 15, lineHeight: 20 },
  myText: { color: '#000', fontWeight: '600' },
  theirText: { color: '#FFF' },
  timeText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 4 },
  blurInputContainer: {
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 35 : 20,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 28,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  input: { flex: 1, color: '#FFF', fontSize: 16, maxHeight: 100, paddingTop: 8, paddingBottom: 8 },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
});

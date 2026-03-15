/* ========================= app/gym-details/[id].js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Clock,
  Calendar,
  Users,
  ShoppingBag,
  Map as MapIcon,
  Newspaper,
  MoreVertical,
  MapPin,
  ShieldCheck,
  CheckCircle,
  Info,
  BarChart3,
  FileText,
  ShoppingCart,
  Minus,
  Plus,
  X,
  Ticket,
  Image as ImageIcon,
  MessageSquare,
  Star,
  Trash2,
  Megaphone,
  Trophy,
  AlertTriangle,
  BarChart2,
  Heart,
  Check,
  Send,
  Crown,
  User,
  Gift,
  UserPlus,
  Shirt,
  Zap,
  Watch,
  Package,
  LayoutGrid,
  Dumbbell,
  ChevronDown,
  ChevronUp,
  QrCode,
} from 'lucide-react-native';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { Video } from 'expo-av';
import { auth, db } from '../../src/config/firebase';
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  writeBatch,
  onSnapshot,
  deleteDoc,
  setDoc,
  getDocs,
  orderBy,
  addDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import QRCode from 'react-native-qrcode-svg';

// IMPORTS COMPOSANTS EXTERNES
import MapTab from '../../src/components/MapTab';
import { joinGymRequest } from '../../src/services/discoverService';

const { width, height } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- UTILITAIRES ---
const hexToRgba = (hex, opacity) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${opacity})`
    : `rgba(255,255,255,${opacity})`;
};

const getTimeAgo = (timestamp) => {
  if (!timestamp) return "À l'instant";
  const now = new Date();
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const diff = (now - date) / 1000;
  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} j`;
};

// --- FONCTION POUR RECUPERER LE VRAI PROFIL UTILISATEUR ---
const fetchUserProfile = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const data = userDoc.data();
      const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim();
      return {
        name: fullName || 'Membre Inconnu',
        photo: data.photoURL || null,
      };
    }
  } catch (e) {
    console.log('Erreur fetch user', e);
  }
  const user = auth.currentUser;
  return { name: user?.displayName || 'Membre', photo: user?.photoURL };
};

// --- FONCTION D'AIDE POUR LES NOTIFICATIONS ---
const sendNotification = async (gymId, type, content, postId, postMedia = null) => {
  const user = auth.currentUser;
  if (!user) return;
  const profile = await fetchUserProfile(user.uid);
  try {
    await addDoc(collection(db, 'gyms', gymId, 'notifications'), {
      type: type,
      userId: user.uid,
      userName: profile.name,
      userPhoto: profile.photo,
      postId: postId,
      postMedia: postMedia,
      content: content,
      createdAt: serverTimestamp(),
      read: false,
    });
  } catch (e) {
    console.log('Erreur notif', e);
  }
};

// --- COMPOSANT ROW USER (Style Feed Admin) ---
const UserRowItem = ({ uid, info }) => {
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    if (!uid) return;
    let isMounted = true;
    getDoc(doc(db, 'users', uid)).then((s) => {
      if (s.exists() && isMounted) setUserData(s.data());
    });
    return () => {
      isMounted = false;
    };
  }, [uid]);

  const name = userData ? `${userData.firstName} ${userData.lastName || ''}` : 'Chargement...';
  const photo = userData?.photoURL;

  return (
    <View style={styles.studentRow}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: 24, height: 24, borderRadius: 12 }} />
        ) : (
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: '#333',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#FFF', fontSize: 10 }}>{name?.[0] || '?'}</Text>
          </View>
        )}
        <Text style={styles.studentNameCompact}>{name}</Text>
      </View>
      {info && <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}>{info}</Text>}
    </View>
  );
};

// --- SOUS-COMPOSANTS POUR LE FEED ---

const ResultContent = ({ data }) => (
  <View style={styles.scoreContainer}>
    <View style={styles.teamBox}>
      <Text style={styles.teamName} numberOfLines={1}>
        {data.teamA || 'Nous'}
      </Text>
      <Text style={styles.scoreText}>{data.scoreA || '0'}</Text>
    </View>
    <View style={styles.versusBox}>
      <Text style={styles.versusText}>VS</Text>
    </View>
    <View style={styles.teamBox}>
      <Text style={styles.teamName} numberOfLines={1}>
        {data.teamB || 'Eux'}
      </Text>
      <Text style={styles.scoreText}>{data.scoreB || '0'}</Text>
    </View>
  </View>
);

const EventContent = ({ data, postId, gymId, participants = [] }) => {
  const user = auth.currentUser;
  const isParticipating = participants.includes(user?.uid);
  const [expanded, setExpanded] = useState(false);

  const toggleParticipation = async () => {
    if (!user) return;
    const postRef = doc(db, 'gyms', gymId, 'posts', postId);
    try {
      if (isParticipating) {
        await updateDoc(postRef, { participants: arrayRemove(user.uid) });
      } else {
        await updateDoc(postRef, { participants: arrayUnion(user.uid) });
        await sendNotification(
          gymId,
          'event_join',
          `participe à l'événement : ${data.eventTitle}`,
          postId
        );
      }
    } catch (e) {
      console.log(e);
    }
  };

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={styles.eventContainer}>
      <Text style={styles.eventTitle}>{data.eventTitle || 'Événement Club'}</Text>
      <View style={styles.eventRow}>
        <Calendar size={14} color="#007AFF" />
        <Text style={styles.eventInfoText}>{data.eventDate || 'Date à venir'}</Text>
      </View>
      {data.eventLocation && (
        <View style={styles.eventRow}>
          <MapPin size={14} color="#007AFF" />
          <Text style={styles.eventInfoText}>{data.eventLocation}</Text>
        </View>
      )}

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 12,
        }}
      >
        <TouchableOpacity
          style={[styles.rsvpBtn, isParticipating && styles.rsvpBtnActive]}
          onPress={toggleParticipation}
        >
          <Text style={[styles.rsvpText, isParticipating && { color: '#FFF' }]}>
            {isParticipating ? 'Inscrit' : 'Je participe'}
          </Text>
        </TouchableOpacity>

        {participants.length > 0 && (
          <TouchableOpacity
            onPress={toggleExpanded}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>
              {participants.length} participant(s)
            </Text>
            {expanded ? (
              <ChevronUp size={14} color="rgba(255,255,255,0.6)" />
            ) : (
              <ChevronDown size={14} color="rgba(255,255,255,0.6)" />
            )}
          </TouchableOpacity>
        )}
      </View>

      {expanded && (
        <View style={styles.expandedContainer}>
          {participants.map((uid) => (
            <UserRowItem key={uid} uid={uid} info="Inscrit" />
          ))}
        </View>
      )}
    </View>
  );
};

const PollContent = ({ data, postId, gymId }) => {
  const user = auth.currentUser;
  const [expanded, setExpanded] = useState(false);

  // Structure voters: [{uid: '...', optionIndex: 0}]
  const voters = data.voters || [];
  const currentVote = voters.find((v) => v.uid === user?.uid);
  const currentOptionIndex = currentVote ? currentVote.optionIndex : -1;
  const totalVotes = data.totalVotes || 0;

  const handleVote = async (newOptionIdx) => {
    if (!user) return;

    // Si on clique sur la même option, on ne fait rien (ou on pourrait annuler)
    if (currentOptionIndex === newOptionIdx) return;

    const postRef = doc(db, 'gyms', gymId, 'posts', postId);

    // Copie profonde pour modifier
    let newOptions = data.pollOptions.map((o) => ({ ...o }));
    let newVoters = [...voters];
    let newTotal = totalVotes;

    if (currentOptionIndex !== -1) {
      // Changement de vote : on retire l'ancien
      if (newOptions[currentOptionIndex].count > 0) newOptions[currentOptionIndex].count--;
      newVoters = newVoters.filter((v) => v.uid !== user.uid);
    } else {
      // Nouveau vote
      newTotal++;
    }

    // Ajout du nouveau vote
    newOptions[newOptionIdx].count++;
    newVoters.push({ uid: user.uid, optionIndex: newOptionIdx });

    try {
      await updateDoc(postRef, {
        pollOptions: newOptions,
        totalVotes: newTotal,
        voters: newVoters,
      });

      // Notification seulement si c'est le premier vote pour éviter le spam
      if (currentOptionIndex === -1) {
        await sendNotification(
          gymId,
          'poll_vote',
          `a voté au sondage : "${data.pollQuestion}"`,
          postId
        );
      }
    } catch (e) {
      console.log('Vote error', e);
    }
  };

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={styles.pollContainer}>
      <Text style={styles.pollQuestion}>{data.pollQuestion}</Text>
      {data.pollOptions.map((opt, idx) => {
        const percent = totalVotes > 0 ? (opt.count / totalVotes) * 100 : 0;
        const isSelected = idx === currentOptionIndex;
        return (
          <TouchableOpacity
            key={idx}
            style={styles.pollOptionWrapper}
            onPress={() => handleVote(idx)}
            activeOpacity={0.8}
          >
            <View style={styles.pollTrack}>
              <View
                style={[
                  styles.pollFill,
                  { width: `${percent}%` },
                  isSelected && { backgroundColor: '#BF5AF2' },
                ]}
              />
            </View>
            <View style={styles.pollContentRow}>
              <Text
                style={[styles.pollOptionText, isSelected && { color: '#FFF', fontWeight: '800' }]}
              >
                {opt.label}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {isSelected && <CheckCircle size={14} color="#FFF" />}
                <Text style={[styles.pollPercentText, isSelected && { color: '#FFF' }]}>
                  {Math.round(percent)}%
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
        <Text style={styles.totalVotesText}>{totalVotes} votes</Text>
        {totalVotes > 0 && (
          <TouchableOpacity
            onPress={toggleExpanded}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Text style={{ color: '#BF5AF2', fontSize: 11, fontWeight: '700' }}>
              Voir les votes
            </Text>
            {expanded ? (
              <ChevronUp size={12} color="#BF5AF2" />
            ) : (
              <ChevronDown size={12} color="#BF5AF2" />
            )}
          </TouchableOpacity>
        )}
      </View>

      {expanded && (
        <View style={styles.expandedContainer}>
          {data.pollOptions.map((opt, idx) => {
            const optVoters = voters.filter((v) => v.optionIndex === idx);
            if (optVoters.length === 0) return null;
            return (
              <View key={idx} style={{ marginBottom: 10 }}>
                <Text
                  style={{ color: '#BF5AF2', fontSize: 10, fontWeight: '700', marginBottom: 5 }}
                >
                  {opt.label}
                </Text>
                {optVoters.map((v, i) => (
                  <UserRowItem key={i} uid={v.uid} />
                ))}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const AlertHeader = ({ title }) => (
  <View style={styles.alertHeader}>
    <AlertTriangle size={20} color="#FFF" fill="#FF453A" />
    <Text style={styles.alertTitle}>{title || 'INFORMATION'}</Text>
  </View>
);

// --- MODAL DE COMMENTAIRE AMELIOREE ---
const CommentModal = ({ visible, onClose, post, gymId }) => {
  const [text, setText] = useState('');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!visible || !post) return;
    const q = query(
      collection(db, 'gyms', gymId, 'posts', post.id, 'comments'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, [visible, post]);

  const handleSend = async () => {
    if (!text.trim()) return;
    const commentText = text.trim();
    setText('');

    const user = auth.currentUser;
    const profile = await fetchUserProfile(user.uid);
    const postRef = doc(db, 'gyms', gymId, 'posts', post.id);

    try {
      await updateDoc(postRef, { commentCount: increment(1) });
      await addDoc(collection(db, 'gyms', gymId, 'posts', post.id, 'comments'), {
        userId: user.uid,
        userName: profile.name,
        userPhoto: profile.photo,
        text: commentText,
        createdAt: serverTimestamp(),
      });
      const media = post.mediaType === 'image' ? post.mediaUrl : null;
      await sendNotification(gymId, 'comment', `a commenté : "${commentText}"`, post.id, media);
    } catch (e) {
      Alert.alert('Erreur', 'Envoi impossible');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.commentModalOverlay}>
        <View style={styles.commentModalContent}>
          <View style={styles.commentHeader}>
            <Text style={styles.commentTitle}>Commentaires</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator color="#34C759" style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 20 }}
              ListEmptyComponent={
                <Text style={styles.emptyText}>Soyez le premier à commenter.</Text>
              }
              renderItem={({ item }) => (
                <View style={styles.commentItem}>
                  {item.userPhoto ? (
                    <Image source={{ uri: item.userPhoto }} style={styles.commentAvatar} />
                  ) : (
                    <View
                      style={[
                        styles.commentAvatar,
                        { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' },
                      ]}
                    >
                      <Text style={{ color: '#FFF', fontWeight: '700' }}>{item.userName?.[0]}</Text>
                    </View>
                  )}
                  <View style={styles.commentBubble}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.commentUser}>{item.userName}</Text>
                      <Text style={styles.commentDate}>{getTimeAgo(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.commentText}>{item.text}</Text>
                  </View>
                </View>
              )}
            />
          )}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
          >
            <View style={styles.commentInputContainer}>
              <TextInput
                style={styles.commentInputRounded}
                placeholder="Ajouter un commentaire..."
                placeholderTextColor="#666"
                value={text}
                onChangeText={setText}
                multiline
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={!text.trim()}
                style={[styles.sendBtnCircle, !text.trim() && { opacity: 0.5 }]}
              >
                <Send size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
};

const PostCard = ({ post, gymId }) => {
  const user = auth.currentUser;
  const isVideo = post.mediaType === 'video';
  const likes = post.likes || [];
  const commentCount = post.commentCount || 0;
  const isLiked = likes.includes(user?.uid);
  const [showCommentModal, setShowCommentModal] = useState(false);

  const formatDate = (ts) => {
    if (!ts) return '...';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return `${d.getDate()}/${d.getMonth() + 1} à ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const toggleLike = async () => {
    if (!user) return;
    const postRef = doc(db, 'gyms', gymId, 'posts', post.id);
    try {
      if (isLiked) {
        await updateDoc(postRef, { likes: arrayRemove(user.uid) });
      } else {
        await updateDoc(postRef, { likes: arrayUnion(user.uid) });
        const media = post.mediaType === 'image' ? post.mediaUrl : null;
        await sendNotification(gymId, 'like', 'a aimé votre publication.', post.id, media);
      }
    } catch (e) {
      console.log('Like error:', e);
    }
  };

  const isAlert = post.category === 'alert';
  const containerStyle = isAlert ? styles.postCardAlert : styles.postCard;

  return (
    <View style={containerStyle}>
      {isAlert && <AlertHeader title={post.title} />}
      <View style={styles.postHeader}>
        <View style={styles.adminAvatar}>
          <Megaphone size={14} color="#000" />
        </View>
        <View>
          <Text style={styles.adminName}>L'équipe du club</Text>
          <Text style={styles.postDate}>{formatDate(post.createdAt)}</Text>
        </View>

        {post.category === 'result' && (
          <View style={[styles.tagBadge, { backgroundColor: '#FFD700' }]}>
            <Trophy size={10} color="#000" />
            <Text style={[styles.tagText, { color: '#000' }]}>SCORE</Text>
          </View>
        )}
        {post.category === 'event' && (
          <View style={[styles.tagBadge, { backgroundColor: '#007AFF' }]}>
            <Calendar size={10} color="#FFF" />
            <Text style={styles.tagText}>EVENT</Text>
          </View>
        )}
        {post.category === 'poll' && (
          <View style={[styles.tagBadge, { backgroundColor: '#BF5AF2' }]}>
            <BarChart2 size={10} color="#FFF" />
            <Text style={styles.tagText}>VOTE</Text>
          </View>
        )}
      </View>

      {post.content ? <Text style={styles.postContent}>{post.content}</Text> : null}

      {post.category === 'result' && <ResultContent data={post} />}
      {post.category === 'event' && (
        <EventContent data={post} postId={post.id} gymId={gymId} participants={post.participants} />
      )}
      {post.category === 'poll' && <PollContent data={post} postId={post.id} gymId={gymId} />}

      {post.mediaUrl && (
        <View style={styles.mediaContainer}>
          {isVideo ? (
            <Video
              source={{ uri: post.mediaUrl }}
              style={styles.media}
              useNativeControls
              resizeMode="cover"
              isLooping
            />
          ) : (
            <Image source={{ uri: post.mediaUrl }} style={styles.media} />
          )}
        </View>
      )}

      {/* FOOTER ACTIONS TRANSPARENTES */}
      <View style={styles.postFooter}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={styles.actionChip} onPress={toggleLike}>
            <Heart
              size={16}
              color={isLiked ? '#FF453A' : 'rgba(255,255,255,0.6)'}
              fill={isLiked ? '#FF453A' : 'transparent'}
            />
            {likes.length > 0 && (
              <Text style={[styles.actionChipText, isLiked && { color: '#FF453A' }]}>
                {likes.length}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionChip,
              { borderColor: 'rgba(0,122,255,0.3)', backgroundColor: 'rgba(0,122,255,0.1)' },
            ]}
            onPress={() => setShowCommentModal(true)}
          >
            <MessageSquare size={16} color="rgba(0,122,255,0.8)" />
            {commentCount > 0 && (
              <Text style={[styles.actionChipText, { color: 'rgba(0,122,255,0.8)' }]}>
                {commentCount}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <CommentModal
        visible={showCommentModal}
        onClose={() => setShowCommentModal(false)}
        post={post}
        gymId={gymId}
      />
    </View>
  );
};

// --- COMPOSANT PLACEHOLDER ---
const PlaceholderTab = ({ title, icon: Icon, desc }) => (
  <View style={styles.tabContent}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.placeholderContainer}>
      <View style={styles.placeholderIconBg}>{Icon && <Icon size={32} color="#34C759" />}</View>
      <Text style={styles.placeholderTitle}>Rien à afficher</Text>
      <Text style={styles.placeholderDesc}>{desc}</Text>
    </View>
  </View>
);

// 🔥 PARTNER OFFER CARD (Live Sync)
const PartnerOfferCard = ({ offer }) => {
  if (!offer) return null;
  const limit = offer.limit || 1;
  const frequency = offer.frequency || 'once';
  const freqLabel =
    frequency === 'weekly'
      ? 'par semaine'
      : frequency === 'monthly'
        ? 'par mois'
        : frequency === 'yearly'
          ? 'par an'
          : 'au total';

  return (
    <View style={styles.partnerOfferWrapper}>
      <LinearGradient
        colors={['rgba(255, 214, 10, 0.1)', 'rgba(255, 214, 10, 0.02)']}
        style={styles.partnerOfferCard}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.partnerHeaderRow}>
          <View style={styles.partnerIconBox}>
            <Gift size={16} color="#FFD60A" />
          </View>
          <View style={styles.partnerBadge}>
            <Crown size={10} color="#000" fill="#000" />
            <Text style={styles.partnerBadgeText}>AVANTAGE PARTNER+</Text>
          </View>
        </View>

        <Text style={styles.partnerMainTitle}>{offer.name}</Text>
        <Text style={styles.partnerDesc}>{offer.description}</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 }}>
          <CheckCircle size={14} color="#FFD60A" />
          <Text style={{ color: '#FFD60A', fontSize: 13, fontWeight: '700' }}>
            {limit} Séance(s) offerte(s) {freqLabel}
          </Text>
        </View>
      </LinearGradient>
    </View>
  );
};

// 1. CARTE OFFRE CLASSIQUE
const OfferDisplayCard = ({ offer }) => (
  <View style={styles.offerCard}>
    <View style={styles.offerHeader}>
      <Ticket size={16} color="#34C759" style={{ marginRight: 8 }} />
      <Text style={styles.offerTitle} numberOfLines={1}>
        {offer.name}
      </Text>
    </View>
    <View style={styles.offerPrices}>
      {offer.prices?.session ? (
        <Text style={styles.offerPriceItem}>
          {offer.prices.session}€ <Text style={styles.offerUnit}>/séance</Text>
        </Text>
      ) : null}
      {offer.prices?.month ? (
        <Text style={styles.offerPriceItem}>
          {offer.prices.month}€ <Text style={styles.offerUnit}>/mois</Text>
        </Text>
      ) : null}
      {offer.prices?.year ? (
        <Text style={styles.offerPriceItem}>
          {offer.prices.year}€ <Text style={styles.offerUnit}>/an</Text>
        </Text>
      ) : null}
    </View>
    {offer.planning?.length > 0 && (
      <Text style={styles.offerDetail}>{offer.planning.length} cours inclus/sem</Text>
    )}
  </View>
);

// --- COMPOSANT MODAL SELECTION OFFRE ---
const OfferSelectionModal = ({ visible, onClose, offers, onSelect }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Choisir une formule</Text>
          <TouchableOpacity onPress={onClose}>
            <X size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ gap: 12 }}>
          {(offers || []).map((offer, i) => {
            const isPartnerOffer = offer.type === 'partner_offer';
            return (
              <TouchableOpacity
                key={i}
                style={[styles.offerSelectCard, isPartnerOffer && styles.offerSelectCardPartner]}
                onPress={() => onSelect(offer)}
              >
                {isPartnerOffer && (
                  <View style={styles.modalPartnerBadge}>
                    <Text style={styles.modalPartnerBadgeText}>OFFRE PARTNER+</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[styles.offerSelectTitle, isPartnerOffer && { color: '#FFD60A' }]}>
                    {offer.name}
                  </Text>
                  <View
                    style={[styles.selectCircle, isPartnerOffer && { borderColor: '#FFD60A' }]}
                  />
                </View>
                <View style={styles.offerPrices}>
                  {isPartnerOffer ? (
                    <Text style={styles.offerDescSmall}>{offer.description}</Text>
                  ) : (
                    <Text style={styles.offerPriceItem}>
                      {offer.price || offer.prices?.month || '0'}€{' '}
                      <Text style={styles.offerUnit}>/mois</Text>
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

// --- 🎫 NOUVEAU COMPOSANT : PASS TAB ---
const PassTab = ({ gymId, status, offer }) => {
  const [qrValue, setQrValue] = useState(null);

  useEffect(() => {
    if (status !== 'active') return;

    const generateToken = () => {
      if (auth.currentUser) {
        const payload = {
          uid: auth.currentUser.uid,
          gymId: gymId,
          timestamp: Date.now(),
        };
        setQrValue(JSON.stringify(payload));
      }
    };

    generateToken();
    const interval = setInterval(generateToken, 60000); // Rafraîchit chaque minute
    return () => clearInterval(interval);
  }, [gymId, status]);

  if (status !== 'active') {
    return (
      <View style={styles.tabContent}>
        {offer && <PartnerOfferCard offer={offer} />}
        <View
          style={[
            styles.passContainer,
            { backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: '#FFD60A' },
          ]}
        >
          <Crown size={32} color="#FFD60A" />
          <Text style={[styles.passTitle, { color: '#FFF', marginTop: 10 }]}>PASS EN ATTENTE</Text>
          <Text style={[styles.passSubtitle, { color: 'rgba(255,255,255,0.6)' }]}>
            La salle doit valider votre demande avant que votre QR Code n'apparaisse ici.
          </Text>
        </View>
      </View>
    );
  }

  if (!qrValue) return <ActivityIndicator color="#FFD60A" style={{ marginTop: 20 }} />;

  return (
    <View style={styles.tabContent}>
      {offer && <PartnerOfferCard offer={offer} />}
      <View style={styles.passContainer}>
        <View style={styles.passHeader}>
          <Crown size={24} color="#000" fill="#000" />
          <Text style={styles.passTitle}>PASS PARTNER+</Text>
        </View>
        <Text style={styles.passSubtitle}>
          Présentez ce QR Code à l'accueil de la salle pour valider votre accès.
        </Text>

        <View style={styles.qrWrapper}>
          <QRCode value={qrValue} size={200} color="#000" backgroundColor="#FFF" />
        </View>

        <Text style={styles.passWarning}>
          Ce code s'actualise automatiquement toutes les minutes pour garantir votre sécurité.
        </Text>
      </View>
    </View>
  );
};

const TeamTab = ({ coaches = [] }) => {
  if (!coaches || coaches.length === 0)
    return <PlaceholderTab title="Équipe" icon={Users} desc="Aucun coach présenté." />;
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Notre Équipe</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 15 }}
      >
        {coaches.map((c, i) => (
          <View key={i} style={styles.coachCardHorizontal}>
            <View style={styles.coachAvatarLarge}>
              {c.image ? (
                <Image source={{ uri: c.image }} style={styles.coachAvatarImg} />
              ) : (
                <Text style={styles.coachInitialsLarge}>{c.name?.charAt(0)}</Text>
              )}
            </View>
            <Text style={styles.coachNameLarge}>{c.name}</Text>
            <Text style={styles.coachSpecialtyLarge}>{c.specialty}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const PhotosTab = ({ photos = [] }) => {
  if (!photos || photos.length === 0)
    return <PlaceholderTab title="Photos" icon={ImageIcon} desc="Aucune photo disponible." />;
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Galerie</Text>
      <View style={styles.photoGrid}>
        {photos.map((uri, i) => (
          <Image key={i} source={{ uri }} style={styles.gridPhoto} resizeMode="cover" />
        ))}
      </View>
    </View>
  );
};

const ReviewsTab = ({ gymId }) => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'gyms', gymId, 'sessionReviews'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [gymId]);

  if (loading) return <ActivityIndicator color="#34C759" style={{ marginTop: 20 }} />;
  if (reviews.length === 0)
    return <PlaceholderTab title="Avis" icon={MessageSquare} desc="Aucun avis pour le moment." />;

  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Avis membres</Text>
      {reviews.map((r) => (
        <View key={r.id} style={styles.reviewCard}>
          <View style={styles.reviewHeader}>
            <View style={styles.reviewUser}>
              <View style={styles.reviewAvatar}>
                {r.userPhoto ? (
                  <Image source={{ uri: r.userPhoto }} style={{ width: '100%', height: '100%' }} />
                ) : (
                  <Text style={styles.reviewAvatarText}>{r.userName?.[0]}</Text>
                )}
              </View>
              <View>
                <Text style={styles.reviewName}>{r.userName}</Text>
                <Text style={styles.reviewDate}>{getTimeAgo(r.createdAt)}</Text>
              </View>
            </View>
            <View style={styles.starsRow}>
              {Array.from({ length: 5 }).map((_, k) => (
                <Star
                  key={k}
                  size={12}
                  color={k < r.rating ? '#FFD700' : '#333'}
                  fill={k < r.rating ? '#FFD700' : 'transparent'}
                />
              ))}
            </View>
          </View>
          <Text style={styles.reviewComment}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
};

const FeedTab = ({ gymId }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!gymId) return;
    const q = query(collection(db, 'gyms', gymId, 'posts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsubscribe;
  }, [gymId]);

  if (loading) return <ActivityIndicator color="#34C759" style={{ marginTop: 40 }} />;
  if (posts.length === 0)
    return <PlaceholderTab title="Annonces" icon={Newspaper} desc="Aucune annonce publiée." />;

  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Dernières actualités</Text>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} gymId={gymId} />
      ))}
    </View>
  );
};

const MerchTab = ({ merch = [], gymId, gymName }) => {
  const [selectedItem, setSelectedItem] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [orderSize, setOrderSize] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);

  const [activeCategory, setActiveCategory] = useState('all');

  const MERCH_CATS = [
    { id: 'all', label: 'Tout', icon: LayoutGrid },
    { id: 'clothing', label: 'Vêtements', icon: Shirt },
    { id: 'equipment', label: 'Équipement', icon: Dumbbell },
    { id: 'nutrition', label: 'Nutrition', icon: Zap },
    { id: 'accessory', label: 'Accessoire', icon: Watch },
    { id: 'other', label: 'Autre', icon: Package },
  ];

  const openOrder = (item) => {
    setSelectedItem(item);
    setOrderSize(Object.keys(item.sizes).find((s) => item.sizes[s] > 0) || null);
    setQuantity(1);
    setShowModal(true);
  };

  const handleReserve = async () => {
    if (!orderSize) return Alert.alert('Taille', 'Veuillez choisir une taille.');
    setLoading(true);
    try {
      const user = auth.currentUser;
      await addDoc(collection(db, 'merchReservations'), {
        gymId,
        gymName,
        userId: user.uid,
        userName: user.displayName || 'Membre',
        itemId: selectedItem.id,
        itemName: selectedItem.name,
        price: selectedItem.price,
        size: orderSize,
        quantity: quantity,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      setShowModal(false);
      Alert.alert('Succès', 'Demande envoyée !');
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de réserver.');
    } finally {
      setLoading(false);
    }
  };

  const filteredMerch = merch.filter(
    (m) => activeCategory === 'all' || m.category === activeCategory
  );

  if (merch.length === 0)
    return <PlaceholderTab title="Boutique" icon={ShoppingBag} desc="Aucun article disponible." />;

  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Boutique du club</Text>

      <View style={{ marginBottom: 15, height: 40 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingRight: 20 }}
        >
          {MERCH_CATS.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                onPress={() => setActiveCategory(cat.id)}
              >
                <Icon size={14} color={isActive ? '#000' : 'rgba(255,255,255,0.7)'} />
                <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {filteredMerch.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ShoppingBag size={40} color="rgba(255,255,255,0.2)" />
          <Text style={styles.emptyText}>Aucun article dans cette catégorie.</Text>
        </View>
      ) : (
        filteredMerch.map((item) => (
          <View key={item.id} style={styles.merchRow}>
            <View style={styles.merchLeft}>
              <Image source={{ uri: item.images[0] }} style={styles.merchThumb} />
              <View style={styles.merchPriceBadge}>
                <Text style={styles.merchPriceText}>{item.price}€</Text>
              </View>
            </View>
            <View style={styles.merchRight}>
              <View>
                <Text style={styles.merchName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.merchDescShort} numberOfLines={1}>
                  {item.description}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.miniStockScroll}
                >
                  {Object.entries(item.sizes).map(
                    ([size, stock]) =>
                      stock > 0 && (
                        <View key={size} style={styles.miniStockBadge}>
                          <Text style={styles.miniStockText}>
                            {size} • {stock}
                          </Text>
                        </View>
                      )
                  )}
                </ScrollView>
              </View>
              <TouchableOpacity style={styles.merchReserveBtn} onPress={() => openOrder(item)}>
                <ShoppingCart size={14} color="#000" />
                <Text style={styles.merchReserveText}>Réserver</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.merchModalOverlay}>
          <View style={styles.merchModalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalOrderTitle}>Réserver</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <X size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
            {selectedItem && (
              <View style={styles.modalOrderBody}>
                <View style={styles.orderSummary}>
                  <Image source={{ uri: selectedItem.images[0] }} style={styles.orderImg} />
                  <View style={{ flex: 1, marginLeft: 15 }}>
                    <Text style={styles.orderName}>{selectedItem.name}</Text>
                    <Text style={styles.orderPrice}>{selectedItem.price}€ / unité</Text>
                  </View>
                </View>
                <Text style={styles.modalSectionLabel}>TAILLE</Text>
                <View style={styles.sizeSelectionRow}>
                  {Object.entries(selectedItem.sizes).map(([size, stock]) => (
                    <TouchableOpacity
                      key={size}
                      disabled={stock <= 0}
                      onPress={() => setOrderSize(size)}
                      style={[
                        styles.sizeChip,
                        orderSize === size && styles.sizeChipActive,
                        stock <= 0 && styles.sizeChipDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sizeChipText,
                          orderSize === size && styles.sizeChipTextActive,
                        ]}
                      >
                        {size}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.modalSectionLabel}>QUANTITÉ</Text>
                <View style={styles.qtyRow}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => setQuantity(Math.max(1, quantity - 1))}
                  >
                    <Minus size={20} color="#FFF" />
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{quantity}</Text>
                  <TouchableOpacity style={styles.qtyBtn} onPress={() => setQuantity(quantity + 1)}>
                    <Plus size={20} color="#FFF" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.orderConfirmBtn}
                  onPress={handleReserve}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Text style={styles.orderConfirmText}>
                      Confirmer • {(selectedItem.price * quantity).toFixed(2)}€
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const DocumentsTab = ({ documents = [] }) => {
  const handleOpen = async (url) => {
    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(url);
      } else Alert.alert('Erreur', 'Aperçu non disponible.');
    } catch (e) {
      Alert.alert('Erreur', "Impossible d'ouvrir le fichier.");
    }
  };
  if (documents.length === 0)
    return <PlaceholderTab title="Documents" icon={FileText} desc="Aucun document." />;
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Documents</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 15 }}
      >
        {documents.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.docMemberCard}
            onPress={() => handleOpen(item.url)}
          >
            <View style={styles.docMemberPreview}>
              {item.name.toLowerCase().endsWith('.pdf') ? (
                <View style={styles.webviewContainer}>
                  <WebView
                    source={{ uri: item.url }}
                    style={styles.actualPreview}
                    scrollEnabled={false}
                  />
                </View>
              ) : (
                <Image source={{ uri: item.url }} style={styles.actualPreview} resizeMode="cover" />
              )}
            </View>
            <Text style={styles.docMemberName} numberOfLines={1}>
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const HoursTab = ({ hours, gymId, hasMuscu }) => {
  const [forecasts, setForecasts] = useState({});
  const [userIntents, setUserIntents] = useState([]);
  const [activeDate, setActiveDate] = useState(new Date());

  const activeDayKey = useMemo(
    () =>
      ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
        activeDate.getDay()
      ],
    [activeDate]
  );
  const dynamicTimeSlots = useMemo(() => {
    const dayHours = hours?.[activeDayKey];
    if (!dayHours || !dayHours.isOpen) return [];
    const slots = [];
    const start = parseInt(dayHours.open.split(':')[0]);
    const end = parseInt(dayHours.close.split(':')[0]);
    for (let h = start; h < end; h += 2) slots.push(h < 10 ? `0${h}:00` : `${h}:00`);
    return slots;
  }, [hours, activeDayKey]);

  useEffect(() => {
    if (!hasMuscu) return;
    const dateStr = activeDate.toISOString().split('T')[0];
    const unsub = onSnapshot(
      query(collection(db, 'affluence'), where('gymId', '==', gymId), where('date', '==', dateStr)),
      (snap) => {
        const counts = {};
        const intents = [];
        snap.docs.forEach((d) => {
          const data = d.data();
          counts[data.slot] = (counts[data.slot] || 0) + 1;
          if (data.userId === auth.currentUser.uid) intents.push(data.slot);
        });
        setForecasts(counts);
        setUserIntents(intents);
      }
    );
    return () => unsub();
  }, [gymId, hasMuscu, activeDate]);

  const togglePresence = async (slot) => {
    const dateStr = activeDate.toISOString().split('T')[0];
    const docId = `${auth.currentUser.uid}_${dateStr}_${slot.replace(':', '')}`;
    const docRef = doc(db, 'affluence', docId);
    try {
      if (userIntents.includes(slot)) await deleteDoc(docRef);
      else
        await setDoc(docRef, {
          gymId,
          userId: auth.currentUser.uid,
          userName: auth.currentUser.displayName || 'Membre',
          date: dateStr,
          slot: slot,
        });
    } catch (e) {
      Alert.alert('Erreur');
    }
  };

  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Horaires</Text>
      <View style={styles.gridContainer}>
        {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
          (day) => {
            const h = hours?.[day];
            const label = {
              monday: 'Lundi',
              tuesday: 'Mardi',
              wednesday: 'Mercredi',
              thursday: 'Jeudi',
              friday: 'Vendredi',
              saturday: 'Samedi',
              sunday: 'Dimanche',
            }[day];
            return (
              <View
                key={day}
                style={[
                  styles.hourRow,
                  ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
                    new Date().getDay()
                  ] === day && styles.hourRowToday,
                ]}
              >
                <Text style={styles.dayLabel}>{label}</Text>
                <View
                  style={[styles.statusDot, { backgroundColor: h?.isOpen ? '#34C759' : '#FF453A' }]}
                />
                <Text style={[styles.timeLabel, !h?.isOpen && { color: 'rgba(255,255,255,0.3)' }]}>
                  {h?.isOpen ? `${h.open} - ${h.close}` : 'Fermé'}
                </Text>
              </View>
            );
          }
        )}
      </View>
      {hasMuscu && (
        <View style={{ marginTop: 40 }}>
          <View style={styles.affluenceHeader}>
            <BarChart3 size={20} color="#34C759" />
            <Text style={styles.sectionTitle}>Ma venue</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateScroll}
          >
            {Array.from({ length: 7 }).map((_, i) => {
              const d = new Date();
              d.setDate(d.getDate() + i);
              const isSel = d.toDateString() === activeDate.toDateString();
              return (
                <TouchableOpacity
                  key={i}
                  style={[styles.dateChip, isSel && styles.dateChipActive]}
                  onPress={() => setActiveDate(d)}
                >
                  <Text style={[styles.dayName, isSel && styles.dayNameActive]}>
                    {d.toLocaleDateString('fr-FR', { weekday: 'short' })}
                  </Text>
                  <Text style={[styles.dayNum, isSel && styles.dayNumActive]}>{d.getDate()}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
          >
            {dynamicTimeSlots.map((slot) => (
              <TouchableOpacity
                key={slot}
                style={[
                  styles.affluenceChip,
                  userIntents.includes(slot) && styles.affluenceChipActive,
                ]}
                onPress={() => togglePresence(slot)}
              >
                <Text
                  style={[
                    styles.affluenceTime,
                    userIntents.includes(slot) && styles.affluenceTimeActive,
                  ]}
                >
                  {slot}
                </Text>
                <Text
                  style={[
                    styles.affluenceCount,
                    userIntents.includes(slot) && styles.affluenceCountActive,
                  ]}
                >
                  {forecasts[slot] || 0} p.
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const PlanningTab = ({ planning, offerName }) => (
  <View style={styles.tabContent}>
    <View style={styles.sectionHeaderRow}>
      <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Planning</Text>
      {offerName && offerName !== 'Aucune' && (
        <View style={styles.filterBadge}>
          <Ticket size={12} color="#34C759" />
          <Text style={styles.filterBadgeText} numberOfLines={1} ellipsizeMode="tail">
            Filtré: {offerName}
          </Text>
        </View>
      )}
    </View>
    {planning && planning.length > 0 ? (
      planning.map((s, i) => (
        <View key={i} style={styles.planningCard}>
          <View style={styles.timeBox}>
            <Text style={styles.timeStart}>{s.startTime}</Text>
            <Text style={styles.timeEnd}>{s.endTime}</Text>
          </View>
          <View style={styles.classInfo}>
            <Text style={styles.classTitle}>{s.activity}</Text>
            <Text style={styles.classCoach}>{s.day}</Text>
            {(!offerName || offerName === 'Aucune') && s.sourceOffer && (
              <Text style={styles.sourceOfferText}>{s.sourceOffer}</Text>
            )}
          </View>
          <View style={styles.joinBtn}>
            <Text style={styles.joinText}>Séance</Text>
          </View>
        </View>
      ))
    ) : (
      <Text style={styles.emptyText}>Aucun cours disponible.</Text>
    )}
  </View>
);

const BookingTab = ({ gymId, courtCount }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [bookings, setBookings] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const timeSlots = [];
  for (let i = 8; i < 22; i++) {
    timeSlots.push(`${i < 10 ? '0' + i : i}:00`);
    timeSlots.push(`${i < 10 ? '0' + i : i}:30`);
  }

  useEffect(() => {
    setLoadingBookings(true);
    const start = new Date(selectedDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(selectedDate);
    end.setHours(23, 59, 59, 999);
    const unsub = onSnapshot(
      query(
        collection(db, 'bookings'),
        where('gymId', '==', gymId),
        where('startTime', '>=', start.toISOString()),
        where('startTime', '<=', end.toISOString())
      ),
      (snap) => {
        setBookings(snap.docs.map((d) => d.data()));
        setLoadingBookings(false);
      }
    );
    return () => unsub();
  }, [selectedDate, gymId]);

  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Réserver un terrain</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateScroll}
      >
        {Array.from({ length: 7 }).map((_, i) => {
          const d = new Date();
          d.setDate(d.getDate() + i);
          const isSelected = d.toDateString() === selectedDate.toDateString();
          return (
            <TouchableOpacity
              key={i}
              style={[styles.dateChip, isSelected && styles.dateChipActive]}
              onPress={() => setSelectedDate(d)}
            >
              <Text style={[styles.dayName, isSelected && styles.dayNameActive]}>
                {d.toLocaleDateString('fr-FR', { weekday: 'short' })}
              </Text>
              <Text style={[styles.dayNum, isSelected && styles.dayNumActive]}>{d.getDate()}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {loadingBookings ? (
        <ActivityIndicator color="#34C759" />
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.gridScroll}>
          <View>
            <View style={styles.gridHeaderRow}>
              <View style={styles.timeHeaderCell} />
              {Array.from({ length: courtCount || 4 }).map((_, i) => (
                <View key={i} style={styles.courtHeaderCell}>
                  <Text style={styles.courtHeaderTitle}>T{i + 1}</Text>
                </View>
              ))}
            </View>
            {timeSlots.map((time) => (
              <View key={time} style={styles.gridRow}>
                <View style={styles.timeCell}>
                  <Text style={styles.timeText}>{time}</Text>
                </View>
                {Array.from({ length: courtCount || 4 }).map((_, cIdx) => {
                  const booked = bookings.some(
                    (b) =>
                      new Date(b.startTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      }) === time && b.courtNumber === cIdx + 1
                  );
                  const selected = selectedSlot?.time === time && selectedSlot?.court === cIdx + 1;
                  return (
                    <TouchableOpacity
                      key={cIdx}
                      style={[
                        styles.slotCell,
                        booked && styles.slotBooked,
                        selected && styles.slotSelected,
                      ]}
                      disabled={booked}
                      onPress={() => setSelectedSlot({ time, court: cIdx + 1 })}
                    >
                      {booked ? (
                        <Text style={styles.bookedText}>Occupé</Text>
                      ) : (
                        selected && <CheckCircle size={14} color="#000" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
};

// --- ECRAN PRINCIPAL ---
export default function GymDetailsScreen() {
  const { id, initialTab } = useLocalSearchParams();
  const router = useRouter();
  const [gym, setGym] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab || 'feed');
  const [membership, setMembership] = useState(null);
  const [allSessionsData, setAllSessionsData] = useState([]);
  const [filteredPlanning, setFilteredPlanning] = useState([]);
  const [offerModalVisible, setOfferModalVisible] = useState(false);
  const [loadingAction, setLoadingAction] = useState(false);

  // DÉFINITION DYNAMIQUE DES TABS AVEC COULEURS
  const tabs = useMemo(() => {
    const baseTabs = [
      { key: 'feed', label: 'Feed', icon: Newspaper, color: '#32ADE6' },
      { key: 'map', label: 'Map', icon: MapIcon, color: '#FF9F0A' },
      { key: 'booking', label: 'Réserver', icon: Calendar, color: '#FF375F' },
      { key: 'planning', label: 'Planning', icon: Users, color: '#34C759' },
      { key: 'docs', label: 'Documents', icon: FileText, color: '#AF52DE' },
      { key: 'merch', label: 'Boutique', icon: ShoppingBag, color: '#FF2D55' },
      { key: 'hours', label: 'Horaires', icon: Clock, color: '#5AC8FA' },
      { key: 'team', label: 'Équipe', icon: Users, color: '#BF5AF2' },
      { key: 'photos', label: 'Photos', icon: ImageIcon, color: '#FFD60A' },
      { key: 'reviews', label: 'Avis', icon: MessageSquare, color: '#30D158' },
    ];

    const hasPartnerPass =
      membership?.offerType === 'partner_offer' ||
      membership?.offerName === gym?.partnerOffer?.name;

    // Si l'utilisateur a choisi l'offre partner, on ajoute l'onglet Pass au tout début
    if (hasPartnerPass) {
      baseTabs.unshift({ key: 'pass', label: 'Mon Pass', icon: QrCode, color: '#FFD60A' });
    }

    // On retire "booking" si la salle n'a pas de terrains
    return baseTabs.filter((tab) => !(tab.key === 'booking' && !gym?.features?.hasCourts));
  }, [membership, gym]);

  // ÉCOUTEURS TEMPS RÉEL (Salle + Abonnement)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    setLoading(true);

    const unsubGym = onSnapshot(
      doc(db, 'gyms', id),
      (gymSnap) => {
        if (gymSnap.exists()) {
          const gymData = gymSnap.data();
          const disciplines = gymData.disciplines || [];
          const isRental = disciplines.some((d) =>
            ['Tennis', 'Padel', 'Football', 'Futsal', 'Squash', 'Badminton'].includes(d)
          );
          const hasClasses =
            (gymData.offers && gymData.offers.length > 0) ||
            disciplines.some((d) => !['Musculation', 'Fitness'].includes(d));
          const hasMuscu =
            disciplines.includes('Musculation') ||
            disciplines.includes('Fitness') ||
            disciplines.includes('CrossFit');
          gymData.features = {
            hasCourts: gymData.features?.hasCourts || isRental,
            hasClasses: gymData.features?.hasClasses || hasClasses,
            hasMuscu: gymData.features?.hasMuscu || hasMuscu,
          };

          setGym({ id, ...gymData });

          let allSessions = [];
          if (gymData.offers) {
            gymData.offers.forEach((o) => {
              if (o.planning) {
                o.planning.forEach((p) => allSessions.push({ ...p, sourceOffer: o.name }));
              }
            });
          }

          const daysOrder = {
            Lundi: 1,
            Mardi: 2,
            Mercredi: 3,
            Jeudi: 4,
            Vendredi: 5,
            Samedi: 6,
            Dimanche: 7,
          };
          allSessions.sort((a, b) => {
            if (daysOrder[a.day] !== daysOrder[b.day]) return daysOrder[a.day] - daysOrder[b.day];
            return a.startTime.localeCompare(b.startTime);
          });

          setAllSessionsData(allSessions);
        }
        setLoading(false);
      },
      (e) => {
        console.log(e);
        setLoading(false);
      }
    );

    const unsubMem = onSnapshot(doc(db, 'users', user.uid, 'memberships', id), (memSnap) => {
      if (memSnap.exists()) {
        const memberData = memSnap.data();
        setMembership(memberData);
        if (
          !initialTab &&
          (memberData.offerType === 'partner_offer' || memberData.offerName === 'Partner+')
        ) {
          setActiveTab('pass');
        }
      } else {
        setMembership(null);
      }
    });

    return () => {
      unsubGym();
      unsubMem();
    };
  }, [id, initialTab]);

  // MISE À JOUR DU PLANNING FILTRÉ EN CAS DE CHANGEMENT D'OFFRE
  useEffect(() => {
    if (membership && membership.offerName && membership.offerName !== 'Aucune') {
      setFilteredPlanning(allSessionsData.filter((s) => s.sourceOffer === membership.offerName));
    } else {
      setFilteredPlanning(allSessionsData);
    }
  }, [allSessionsData, membership]);

  const handleJoinPress = (type) => {
    if (type === 'new') {
      const isPartner = ['partner_plus', 'stats_pro'].includes(gym?.subscription?.plan);
      const partnerOfferItem =
        isPartner && gym.partnerOffer ? [{ ...gym.partnerOffer, type: 'partner_offer' }] : [];
      const allOffers = [
        ...partnerOfferItem,
        ...(gym?.offers || []),
        ...(gym?.coachingOffers || []),
      ];

      if (allOffers.length > 0) setOfferModalVisible(true);
      else finalizeJoin('new', null);
    } else finalizeJoin('claim', null);
  };

  const finalizeJoin = async (type, selectedOffer) => {
    const user = auth.currentUser;
    if (!user) return Alert.alert('Erreur', 'Connectez-vous pour rejoindre.');
    setOfferModalVisible(false);
    setLoadingAction(true);
    try {
      const { offerType } = await joinGymRequest(
        gym.id,
        gym.gymName,
        user,
        type,
        selectedOffer?.name ?? null
      );

      if (offerType === 'partner_offer') {
        setActiveTab('pass');
      }

      Alert.alert('Succès', 'Demande envoyée ! En attente de validation par la salle.');
    } catch (e) {
      Alert.alert('Erreur', e.message || "Échec de l'envoi.");
    } finally {
      setLoadingAction(false);
    }
  };

  const handleLeave = () => {
    Alert.alert('Quitter', 'Êtes-vous sûr ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Quitter',
        style: 'destructive',
        onPress: async () => {
          try {
            const batch = writeBatch(db);
            batch.delete(doc(db, 'users', auth.currentUser.uid, 'memberships', id));
            const snap = await getDocs(
              query(
                collection(db, 'gyms', id, 'members'),
                where('userId', '==', auth.currentUser.uid)
              )
            );
            snap.forEach((d) => batch.delete(d.ref));
            await batch.commit();
            router.back();
          } catch (e) {
            Alert.alert('Erreur');
          }
        },
      },
    ]);
  };

  const isPartner = ['partner_plus', 'stats_pro'].includes(gym?.subscription?.plan);
  const combinedOffersForModal = gym
    ? [
        ...(isPartner && gym.partnerOffer ? [{ ...gym.partnerOffer, type: 'partner_offer' }] : []),
        ...(gym.offers || []),
        ...(gym.coachingOffers || []),
      ]
    : [];

  if (loading)
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color="#34C759" size="large" />
      </View>
    );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#050505', '#121212', '#1E1E1E']}
        style={StyleSheet.absoluteFillObject}
      />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <ArrowLeft size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <TouchableOpacity onPress={handleLeave} style={styles.iconBtn}>
            <MoreVertical size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
        <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false}>
          <View style={styles.infoContainer}>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <ShieldCheck size={12} color="#000" />
                <Text style={styles.badgeText}>OFFICIEL</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                <Text style={[styles.badgeText, { color: '#FFF' }]}>{gym?.rating || '5.0'} ★</Text>
              </View>
            </View>
            <Text style={styles.gymName}>{gym?.gymName}</Text>
            <View style={styles.addressRow}>
              <MapPin size={14} color="#34C759" />
              <Text style={styles.addressText}>{gym?.address}</Text>
            </View>
          </View>
          <View style={styles.tabsContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsContent}
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                const themeColor = tab.color;
                const themeBg = isActive ? hexToRgba(themeColor, 0.15) : 'rgba(255,255,255,0.03)';
                const borderColor = isActive ? themeColor : 'transparent';

                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.tabItem, { borderColor: borderColor, backgroundColor: themeBg }]}
                    onPress={() => setActiveTab(tab.key)}
                  >
                    <tab.icon size={16} color={isActive ? themeColor : 'rgba(255,255,255,0.5)'} />
                    <Text
                      style={[
                        styles.tabLabel,
                        isActive && { color: themeColor, fontWeight: '700' },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
          <View style={styles.contentContainer}>
            {activeTab === 'pass' && (
              <PassTab gymId={id} status={membership?.status} offer={gym?.partnerOffer} />
            )}
            {activeTab === 'feed' && <FeedTab gymId={id} />}
            {activeTab === 'map' && <MapTab gymId={id} />}
            {activeTab === 'docs' && <DocumentsTab documents={gym?.registrationDocuments || []} />}
            {activeTab === 'merch' && (
              <MerchTab merch={gym?.merch || []} gymId={id} gymName={gym?.gymName} />
            )}
            {activeTab === 'hours' && (
              <HoursTab hours={gym?.openingHours} gymId={id} hasMuscu={gym?.features?.hasMuscu} />
            )}
            {activeTab === 'planning' && (
              <PlanningTab
                planning={filteredPlanning}
                hasClasses={gym?.features?.hasClasses}
                offerName={membership?.offerName}
              />
            )}
            {activeTab === 'booking' && (
              <BookingTab
                gymId={id}
                courtCount={parseInt(gym?.details?.courtCount || 4)}
                gymName={gym?.gymName}
              />
            )}
            {activeTab === 'team' && <TeamTab coaches={gym?.coaches} />}
            {activeTab === 'photos' && <PhotosTab photos={gym?.photos} />}
            {activeTab === 'reviews' && <ReviewsTab gymId={id} />}
          </View>
          <View style={{ height: 100 }} />
        </ScrollView>

        {/* FOOTER ACTIONS (Masqué si l'user a déjà envoyé une demande, même si c'est pending) */}
        {!membership && (
          <View style={styles.footerActions}>
            <TouchableOpacity
              style={styles.joinButton}
              onPress={() => handleJoinPress('new')}
              disabled={loadingAction}
            >
              {loadingAction ? (
                <ActivityIndicator color="#000" />
              ) : (
                <>
                  <UserPlus size={18} color="#000" />
                  <Text style={styles.joinButtonText}>Rejoindre le club</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.alreadyMemberButton}
              onPress={() => handleJoinPress('claim')}
              disabled={loadingAction}
            >
              <Text style={styles.alreadyMemberText}>Déjà membre</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>

      <OfferSelectionModal
        visible={offerModalVisible}
        onClose={() => setOfferModalVisible(false)}
        offers={combinedOffersForModal}
        onSelect={(offer) => finalizeJoin('new', offer)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoContainer: { paddingHorizontal: 24, paddingVertical: 20 },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#34C759',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#000' },
  gymName: { fontSize: 32, fontWeight: '800', color: '#FFF', marginBottom: 8 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addressText: { color: 'rgba(255,255,255,0.6)', fontSize: 14 },

  tabsContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  tabsContent: { paddingHorizontal: 24, gap: 10 },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabLabel: { color: 'rgba(255,255,255,0.5)', fontWeight: '600', fontSize: 13 },

  contentContainer: { padding: 24 },
  tabContent: { flex: 1 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#FFF', marginBottom: 20 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    width: '100%',
  },

  filterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
    flexShrink: 1,
    marginLeft: 15,
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.3)',
  },
  filterBadgeText: { color: '#34C759', fontWeight: '800', fontSize: 11, flexShrink: 1 },

  gridContainer: { gap: 12 },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1C1E',
    padding: 16,
    borderRadius: 16,
  },
  hourRowToday: { borderColor: 'rgba(52, 199, 89, 0.3)', borderWidth: 1 },
  dayLabel: { color: '#FFF', fontSize: 15, fontWeight: '600', width: 100 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  timeLabel: { color: '#FFF', fontSize: 15, fontWeight: '600', textAlign: 'right', flex: 1 },
  dateScroll: { marginBottom: 20, gap: 10 },
  dateChip: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 70,
    borderRadius: 14,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  dateChipActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  dayName: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 4,
    textTransform: 'capitalize',
  },
  dayNameActive: { color: '#000', fontWeight: '700' },
  dayNum: { fontSize: 18, color: '#FFF', fontWeight: '800' },
  dayNumActive: { color: '#000' },
  affluenceChip: {
    width: 100,
    height: 70,
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  affluenceChipActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  affluenceTime: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  affluenceTimeActive: { color: '#000' },
  affluenceCount: { color: '#34C759', fontSize: 11, fontWeight: '700' },
  affluenceCountActive: { color: '#000', opacity: 0.7 },
  placeholderContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
  },
  placeholderIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  placeholderTitle: { color: '#FFF', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  placeholderDesc: { color: 'rgba(255,255,255,0.4)', textAlign: 'center', maxWidth: '80%' },

  postCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  postCardAlert: {
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FF453A',
  },

  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 69, 58, 0.3)',
  },
  alertTitle: { color: '#FF453A', fontSize: 16, fontWeight: '800', textTransform: 'uppercase' },

  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  adminAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminName: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  postDate: { color: 'rgba(255,255,255,0.4)', fontSize: 11 },

  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  tagText: { fontSize: 9, fontWeight: '800', color: '#FFF' },

  postContent: { color: 'rgba(255,255,255,0.9)', fontSize: 15, lineHeight: 22, marginBottom: 16 },

  mediaContainer: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  media: { width: '100%', height: '100%' },
  postFooter: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingTop: 14,
  },

  // NOUVEAUX STYLES FOOTER CHIPS (Feed Admin)
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,69,58,0.3)',
    backgroundColor: 'rgba(255,69,58,0.1)',
  },
  actionChipText: { color: '#FFF', fontWeight: '700', fontSize: 12 },

  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 15,
    marginBottom: 16,
  },
  teamBox: { flex: 1, alignItems: 'center' },
  teamName: { color: '#FFF', fontSize: 14, fontWeight: '700', marginBottom: 4 },
  scoreText: { color: '#FFD700', fontSize: 24, fontWeight: '900' },
  versusBox: { width: 40, alignItems: 'center' },
  versusText: { color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: '800' },

  eventContainer: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderRadius: 16,
    padding: 15,
    marginBottom: 16,
    gap: 8,
  },
  eventTitle: { color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eventInfoText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500' },
  rsvpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  rsvpBtnActive: { backgroundColor: '#007AFF' },
  rsvpText: { color: '#007AFF', fontWeight: '700' },

  // STYLES EXPANDED ROW (User List)
  expandedContainer: {
    marginTop: 15,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    padding: 10,
  },
  studentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.02)',
  },
  studentNameCompact: { color: '#FFF', fontSize: 13, fontWeight: '500' },

  // STYLES SONDAGES (Feed Admin)
  pollContainer: { gap: 10, marginBottom: 16 },
  pollQuestion: { color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 8 },
  pollOptionWrapper: { marginBottom: 6 },
  pollTrack: {
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  pollFill: { height: '100%', backgroundColor: 'rgba(191, 90, 242, 0.4)' },
  pollContentRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  pollOptionText: { color: '#FFF', fontWeight: '600', fontSize: 13 },
  pollPercentText: { color: '#BF5AF2', fontWeight: '800', fontSize: 13 },
  totalVotesText: { color: 'rgba(255,255,255,0.4)', fontSize: 11 },

  planningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#34C759',
  },
  timeBox: { alignItems: 'center', marginRight: 16, width: 50 },
  timeStart: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  timeEnd: { color: 'rgba(255,255,255,0.4)', fontSize: 12 },
  classInfo: { flex: 1 },
  classTitle: { color: '#FFF', fontWeight: '700', fontSize: 16, marginBottom: 4 },
  classCoach: { color: '#FFF', fontSize: 13, opacity: 0.7, fontWeight: '500' },
  sourceOfferText: { color: '#34C759', fontSize: 11, fontStyle: 'italic', marginTop: 4 },
  joinBtn: {
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  joinText: { color: '#34C759', fontWeight: '700', fontSize: 12 },
  gridScroll: { flexDirection: 'column' },
  gridHeaderRow: { flexDirection: 'row', marginBottom: 8 },
  timeHeaderCell: { width: 50 },
  courtHeaderCell: { width: 70, alignItems: 'center', justifyContent: 'center' },
  courtHeaderTitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '700' },
  gridRow: { flexDirection: 'row', marginBottom: 8, alignItems: 'center' },
  timeCell: { width: 50 },
  timeText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '600' },
  slotCell: {
    width: 60,
    height: 36,
    backgroundColor: '#1C1C1E',
    borderRadius: 8,
    marginHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  slotBooked: { backgroundColor: 'rgba(255, 69, 58, 0.1)', borderColor: 'rgba(255, 69, 58, 0.2)' },
  slotSelected: { backgroundColor: '#34C759', borderColor: '#34C759' },
  bookedText: { color: '#FF453A', fontSize: 9, fontWeight: '700' },
  docMemberCard: {
    width: 120,
    height: 160,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  docMemberPreview: {
    width: '100%',
    height: 110,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.2)',
    marginBottom: 8,
  },
  webviewContainer: { width: '100%', height: '100%', borderRadius: 14, overflow: 'hidden' },
  actualPreview: { width: '100%', height: '100%' },
  docMemberName: { color: '#FFF', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  affluenceHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 5 },

  merchRow: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  merchLeft: { position: 'relative' },
  merchThumb: { width: 110, height: 110, borderRadius: 18, backgroundColor: '#000' },
  merchPriceBadge: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    backgroundColor: '#34C759',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  merchPriceText: { color: '#000', fontWeight: '900', fontSize: 12 },
  merchRight: { flex: 1, paddingLeft: 16, justifyContent: 'space-between' },
  merchName: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  merchDescShort: { color: 'rgba(255,255,255,0.4)', fontSize: 12, lineHeight: 16, marginTop: 4 },
  miniStockScroll: { flexDirection: 'row', marginTop: 8 },
  miniStockBadge: {
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.2)',
  },
  miniStockText: { color: '#34C759', fontSize: 10, fontWeight: '800' },
  merchReserveBtn: {
    backgroundColor: '#34C759',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 12,
  },
  merchReserveText: { color: '#000', fontSize: 12, fontWeight: '800' },
  merchModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  merchModalContent: {
    backgroundColor: '#121212',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    minHeight: '60%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  modalOrderTitle: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  modalOrderBody: { gap: 20 },
  orderSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 15,
    borderRadius: 20,
  },
  orderImg: { width: 70, height: 70, borderRadius: 14 },
  orderName: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  orderPrice: { color: '#34C759', fontSize: 15, fontWeight: '600', marginTop: 2 },
  modalSectionLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sizeSelectionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sizeChip: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  sizeChipActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  sizeChipDisabled: { opacity: 0.2 },
  sizeChipText: { color: 'rgba(255,255,255,0.5)', fontWeight: '700' },
  sizeChipTextActive: { color: '#000' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 25 },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyValue: { color: '#FFF', fontSize: 24, fontWeight: '800' },
  orderConfirmBtn: {
    backgroundColor: '#FFF',
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 10,
  },
  orderConfirmText: { color: '#000', fontSize: 16, fontWeight: '900' },
  emptyText: {
    color: 'rgba(255,255,255,0.3)',
    fontStyle: 'italic',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 20,
  },
  emptyContainer: { alignItems: 'center', paddingVertical: 40 },

  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridPhoto: {
    width: (width - 48 - 20) / 3,
    height: (width - 48 - 20) / 3,
    borderRadius: 12,
    backgroundColor: '#000',
  },

  reviewCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  reviewUser: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  reviewAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  reviewAvatarText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  reviewName: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  reviewDate: { color: 'rgba(255,255,255,0.4)', fontSize: 10 },
  starsRow: { flexDirection: 'row', gap: 2 },
  reviewComment: { color: 'rgba(255,255,255,0.7)', fontSize: 12, lineHeight: 18 },
  deleteReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#121212',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    minHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  modalTitle: { color: '#FFF', fontSize: 22, fontWeight: '800' },

  offerSelectCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  offerSelectTitle: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  selectCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offerPrices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  offerPriceItem: { color: '#34C759', fontWeight: '700', fontSize: 13 },
  offerUnit: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '400' },

  coachCardHorizontal: {
    width: 120,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginRight: 0,
  },
  coachAvatarLarge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    overflow: 'hidden',
  },
  coachAvatarImg: { width: '100%', height: '100%' },
  coachInitialsLarge: { color: '#000', fontWeight: '800', fontSize: 24 },
  coachNameLarge: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 2,
  },
  coachSpecialtyLarge: { color: 'rgba(255,255,255,0.5)', fontSize: 11, textAlign: 'center' },

  // --- COMMENT MODAL STYLES ---
  commentModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  commentModalContent: {
    backgroundColor: '#121212',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    width: '100%',
    height: '80%',
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  commentTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    backgroundColor: '#121212',
  },
  commentInputRounded: {
    flex: 1,
    backgroundColor: '#1C1C1E',
    color: '#FFF',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    maxHeight: 100,
    fontSize: 15,
  },
  sendBtnCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
  },

  commentItem: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  commentAvatar: { width: 36, height: 36, borderRadius: 18 },
  commentBubble: { flex: 1 },
  commentUser: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  commentDate: { color: 'rgba(255,255,255,0.3)', fontSize: 11 },
  commentText: { color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 20, marginTop: 2 },

  // --- MAP STYLES ---
  mapContainer: { flex: 1 },
  mapNodeOverlay: {
    position: 'absolute',
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeAvatarsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  mapAvatarContainer: { position: 'relative' },
  mapAvatarImg: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#FFF' },
  mapAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFF',
  },
  mapAvatarMe: { width: 40, height: 40, borderRadius: 20, borderColor: '#FFD700', borderWidth: 2 },
  mapAvatarText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  levelBadge: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginTop: 4,
  },
  levelBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  mapGoalText: { color: '#FFD700', fontSize: 16, fontWeight: '800', marginTop: 8 },
  mapStartText: { color: 'rgba(255,255,255,0.3)', fontSize: 14, fontWeight: '700', marginTop: -30 },

  // --- MERCH CHIPS ---
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  categoryChipActive: { backgroundColor: '#34C759', borderColor: '#34C759' },
  categoryChipText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },
  categoryChipTextActive: { color: '#000', fontWeight: '700' },

  // --- FOOTER ACTIONS ---
  footerActions: {
    padding: 20,
    backgroundColor: '#121212',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    gap: 12,
  },
  joinButton: {
    flex: 2,
    flexDirection: 'row',
    backgroundColor: '#34C759',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  joinButtonText: { color: '#000', fontSize: 16, fontWeight: '800' },
  alreadyMemberButton: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  alreadyMemberText: { color: '#FFF', fontSize: 14, fontWeight: '700' },

  // 🔥 STYLES PARTNER OFFER (COPIÉS DE DISCOVER)
  partnerOfferWrapper: { marginBottom: 15 },
  partnerOfferCard: { borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#FFD60A' },
  partnerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  partnerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 214, 10, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  partnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFD60A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  partnerBadgeText: { color: '#000', fontSize: 10, fontWeight: '800' },
  partnerMainTitle: { color: '#FFF', fontSize: 18, fontWeight: '800', marginBottom: 4 },
  partnerDesc: { color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18, marginBottom: 10 },
  partnerFooterLine: { height: 2, width: 40, backgroundColor: '#FFD60A', borderRadius: 1 },

  offerSelectCardPartner: { backgroundColor: 'rgba(255, 214, 10, 0.1)', borderColor: '#FFD60A' },
  modalPartnerBadge: {
    position: 'absolute',
    top: -10,
    right: 15,
    backgroundColor: '#FFD60A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modalPartnerBadgeText: { color: '#000', fontSize: 9, fontWeight: '800' },
  offerDescSmall: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontStyle: 'italic' },

  // NOUVEAUX STYLES POUR LE PASS
  passContainer: {
    backgroundColor: '#FFD60A',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginTop: 10,
    marginHorizontal: 5,
  },
  passHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  passTitle: { color: '#000', fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  passSubtitle: {
    color: 'rgba(0,0,0,0.7)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '600',
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#FFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  passWarning: {
    color: 'rgba(0,0,0,0.5)',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 24,
    fontWeight: '600',
  },
});

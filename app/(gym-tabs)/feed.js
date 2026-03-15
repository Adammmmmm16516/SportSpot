/* ========================= app/(gym-tabs)/feed.js ========================= */
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar, FlatList, TouchableOpacity,
  Image, ActivityIndicator, Dimensions, Modal, TextInput, Alert, ScrollView,
  KeyboardAvoidingView, Platform, SectionList, LayoutAnimation, UIManager,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Video } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import {
  Megaphone, Calendar, Trophy, AlertTriangle, Image as ImageIcon, X, Heart,
  MapPin, BarChart2, PlusCircle, MinusCircle, Eye, MessageCircle, Trash2,
  ChevronDown, ChevronUp
} from 'lucide-react-native';

import { auth, db } from '../../src/config/firebase';
import { collection, query, orderBy, onSnapshot, limit, where, getDoc, doc } from 'firebase/firestore';
import { theme } from '../../src/theme/theme';
import { 
  togglePostLike, deletePost, toggleEventParticipation, 
  markNotificationsAsRead, createNewPost 
} from '../../src/services/gymFeedService';

const { width, height } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- UTILITAIRE TEMPS ---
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

// --- TYPES DE POSTS ---
const POST_TYPES = [
  { id: 'standard', label: 'Standard', icon: Megaphone, color: theme.colors.primary },
  { id: 'event', label: 'Événement', icon: Calendar, color: theme.colors.info },
  { id: 'result', label: 'Résultat', icon: Trophy, color: theme.colors.yellow },
  { id: 'alert', label: 'Alerte', icon: AlertTriangle, color: theme.colors.danger },
  { id: 'poll', label: 'Sondage', icon: BarChart2, color: theme.colors.purple },
];

// --- COMPOSANT ROW USER ---
const UserRowItem = ({ uid, info }) => {
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    if (!uid) return;
    let isMounted = true;
    getDoc(doc(db, 'users', uid)).then((s) => {
      if (s.exists() && isMounted) setUserData(s.data());
    });
    return () => { isMounted = false; };
  }, [uid]);

  const name = userData ? `${userData.firstName} ${userData.lastName || ''}` : 'Chargement...';
  const photo = userData?.photoURL;

  return (
    <View style={styles.studentRow}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: 24, height: 24, borderRadius: 12 }} />
        ) : (
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: theme.colors.text, fontSize: 10 }}>{name?.[0] || '?'}</Text>
          </View>
        )}
        <Text style={styles.studentNameCompact}>{name}</Text>
      </View>
      {info && <Text style={{ fontSize: 10, color: theme.colors.textDim }}>{info}</Text>}
    </View>
  );
};

// --- SOUS-COMPOSANTS ---
const ResultContent = ({ data }) => (
  <View style={styles.scoreContainer}>
    <View style={styles.teamBox}>
      <Text style={styles.teamName} numberOfLines={1}>{data.teamA || 'Nous'}</Text>
      <Text style={styles.scoreText}>{data.scoreA || '0'}</Text>
    </View>
    <View style={styles.versusBox}>
      <Text style={styles.versusText}>VS</Text>
    </View>
    <View style={styles.teamBox}>
      <Text style={styles.teamName} numberOfLines={1}>{data.teamB || 'Eux'}</Text>
      <Text style={styles.scoreText}>{data.scoreB || '0'}</Text>
    </View>
  </View>
);

const EventContent = ({ data, postId, participants = [], gymId }) => {
  const user = auth.currentUser;
  const isParticipating = participants.includes(user?.uid);
  const [expanded, setExpanded] = useState(false);

  const handleToggleParticipation = async () => {
    if (postId === 'preview' || !user) return;
    try { await toggleEventParticipation(gymId, postId, user.uid, isParticipating); } 
    catch (e) { console.log(e); }
  };

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={styles.eventContainer}>
      <Text style={styles.eventTitle}>{data.eventTitle || 'Événement'}</Text>
      <View style={styles.eventRow}>
        <Calendar size={14} color={theme.colors.info} />
        <Text style={styles.eventInfoText}>{data.eventDate || 'Date à définir'}</Text>
      </View>
      {data.eventLocation && (
        <View style={styles.eventRow}>
          <MapPin size={14} color={theme.colors.info} />
          <Text style={styles.eventInfoText}>{data.eventLocation}</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
        <TouchableOpacity style={[styles.rsvpBtn, isParticipating && styles.rsvpBtnActive]} onPress={handleToggleParticipation} disabled={postId === 'preview'}>
          <Text style={[styles.rsvpText, isParticipating && { color: theme.colors.text }]}>
            {isParticipating ? 'Inscrit' : 'Je participe'}
          </Text>
        </TouchableOpacity>

        {participants.length > 0 && (
          <TouchableOpacity onPress={toggleExpanded} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>{participants.length} participant(s)</Text>
            {expanded ? <ChevronUp size={14} color={theme.colors.textDim} /> : <ChevronDown size={14} color={theme.colors.textDim} />}
          </TouchableOpacity>
        )}
      </View>

      {expanded && (
        <View style={styles.expandedContainer}>
          {participants.map((uid) => <UserRowItem key={uid} uid={uid} info="Inscrit" />)}
        </View>
      )}
    </View>
  );
};

const PollContent = ({ data }) => {
  const [expanded, setExpanded] = useState(false);
  const voters = data.voters || [];

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={styles.pollContainer}>
      <Text style={styles.pollQuestion}>{data.pollQuestion}</Text>
      {data.pollOptions.map((opt, idx) => {
        const percent = data.totalVotes > 0 ? (opt.count / data.totalVotes) * 100 : 0;
        return (
          <View key={idx} style={styles.pollOptionWrapper}>
            <View style={styles.pollTrack}>
              <View style={[styles.pollFill, { width: `${percent}%` }]} />
            </View>
            <View style={styles.pollContentRow}>
              <Text style={styles.pollOptionText}>{opt.label}</Text>
              <Text style={styles.pollPercentText}>{Math.round(percent)}%</Text>
            </View>
          </View>
        );
      })}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
        <Text style={styles.totalVotesText}>{data.totalVotes || 0} votes</Text>
        {data.totalVotes > 0 && (
          <TouchableOpacity onPress={toggleExpanded} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: theme.colors.purple, fontSize: 11, fontWeight: '700' }}>Voir les votes</Text>
            {expanded ? <ChevronUp size={12} color={theme.colors.purple} /> : <ChevronDown size={12} color={theme.colors.purple} />}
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
                <Text style={{ color: theme.colors.purple, fontSize: 10, fontWeight: '700', marginBottom: 5 }}>{opt.label}</Text>
                {optVoters.map((v, i) => <UserRowItem key={i} uid={v.uid} />)}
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
    <AlertTriangle size={20} color={theme.colors.text} fill={theme.colors.danger} />
    <Text style={styles.alertTitle}>{title || 'INFORMATION'}</Text>
  </View>
);

// --- POST CARD ---
const PostCard = ({ post, gymId, onOpenComments, gymProfile }) => {
  const user = auth.currentUser;
  const isVideo = post.mediaType === 'video';
  const likes = post.likes || [];
  const commentCount = post.commentCount || 0;
  const isLiked = likes.includes(user?.uid);

  const handleLike = async () => {
    if (post.id === 'preview' || !user) return;
    try { await togglePostLike(gymId, post.id, user.uid, isLiked); } catch (e) { console.log(e); }
  };

  const handleDelete = () => {
    Alert.alert('Supprimer', 'Voulez-vous vraiment supprimer cette publication ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
          try { await deletePost(gymId, post.id); } catch (e) { Alert.alert('Erreur', 'Impossible de supprimer.'); }
        }
      },
    ]);
  };

  return (
    <View style={post.category === 'alert' ? styles.postCardAlert : styles.postCard}>
      {post.category === 'alert' && <AlertHeader title={post.title} />}

      <View style={styles.postHeader}>
        <View style={styles.adminAvatar}>
          {gymProfile?.logoUrl ? (
            <Image source={{ uri: gymProfile.logoUrl }} style={styles.avatarImg} />
          ) : (
            <Megaphone size={14} color={theme.colors.background} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.adminName}>{gymProfile?.gymName || 'Club Info'}</Text>
          <Text style={styles.postDate}>{getTimeAgo(post.createdAt)}</Text>
        </View>
        {post.id !== 'preview' && (
          <TouchableOpacity onPress={handleDelete} style={{ marginRight: 10 }}>
            <Trash2 size={18} color={theme.colors.danger} />
          </TouchableOpacity>
        )}

        <View style={styles.headerStats}>
          <View style={[styles.statPill, { backgroundColor: theme.colors.dangerTransparent }]}>
            <Heart size={10} color={likes.length > 0 ? theme.colors.danger : theme.colors.textDim} fill={likes.length > 0 ? theme.colors.danger : 'transparent'} />
            <Text style={[styles.statText, { color: likes.length > 0 ? theme.colors.danger : theme.colors.textDim }]}>{likes.length}</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: 'rgba(0, 122, 255, 0.1)' }]}>
            <MessageCircle size={10} color={theme.colors.info} />
            <Text style={[styles.statText, { color: theme.colors.info }]}>{commentCount}</Text>
          </View>
        </View>
      </View>

      <View style={styles.categoryBadgeRow}>
        {post.category === 'result' && (
          <View style={[styles.tagBadge, { backgroundColor: theme.colors.yellow }]}>
            <Trophy size={10} color={theme.colors.background} />
            <Text style={[styles.tagText, { color: theme.colors.background }]}>SCORE</Text>
          </View>
        )}
        {post.category === 'event' && (
          <View style={[styles.tagBadge, { backgroundColor: theme.colors.info }]}>
            <Calendar size={10} color={theme.colors.text} />
            <Text style={styles.tagText}>EVENT</Text>
          </View>
        )}
      </View>

      {post.content ? <Text style={styles.postContent}>{post.content}</Text> : null}
      {post.category === 'result' && <ResultContent data={post} />}
      {post.category === 'event' && <EventContent data={post} postId={post.id} participants={post.participants} gymId={gymId} />}
      {post.category === 'poll' && <PollContent data={post} postId={post.id} />}

      {post.mediaUrl && (
        <View style={styles.mediaContainer}>
          {isVideo ? (
            <Video source={{ uri: post.mediaUrl }} style={styles.media} useNativeControls resizeMode="cover" isLooping />
          ) : (
            <Image source={{ uri: post.mediaUrl }} style={styles.media} />
          )}
        </View>
      )}

      <View style={styles.postFooter}>
        <TouchableOpacity style={styles.footerAction} onPress={handleLike}>
          <Heart size={26} color={isLiked ? theme.colors.danger : theme.colors.text} fill={isLiked ? theme.colors.danger : 'transparent'} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.footerAction} onPress={() => onOpenComments(post)}>
          <MessageCircle size={26} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
      </View>

      <Text style={styles.likesLabel}>{likes.length} J'aime</Text>
    </View>
  );
};

// --- MODAL COMMENTAIRES ---
const CommentsViewModal = ({ visible, onClose, post, gymId }) => {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!visible || !post || !gymId) return;
    const q = query(collection(db, 'gyms', gymId, 'posts', post.id, 'comments'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, [visible, post]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.activityOverlay}>
        <View style={styles.activityModalContent}>
          <View style={styles.activityHeader}>
            <Text style={styles.activityTitle}>Commentaires</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
              ListEmptyComponent={<Text style={styles.emptyText}>Aucun commentaire.</Text>}
              renderItem={({ item }) => (
                <View style={styles.commentItem}>
                  {item.userPhoto ? (
                    <Image source={{ uri: item.userPhoto }} style={styles.commentAvatar} />
                  ) : (
                    <View style={[styles.commentAvatar, { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }]}>
                      <Text style={{ color: theme.colors.text, fontWeight: '700' }}>{item.userName?.[0]}</Text>
                    </View>
                  )}
                  <View style={styles.commentBubble}>
                    <Text style={styles.commentUser}>{item.userName}</Text>
                    <Text style={styles.commentText}>{item.text}</Text>
                    <Text style={styles.commentDate}>{getTimeAgo(item.createdAt)}</Text>
                  </View>
                </View>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

// --- MODAL D'ACTIVITE (NOTIFICATIONS) ---
const ActivityModal = ({ visible, onClose, gymId }) => {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  const groupNotifications = (notifs) => {
    const today = new Date(); const oneDay = 24 * 60 * 60 * 1000;
    const groups = { today: [], week: [], month: [], older: [] };

    notifs.forEach((n) => {
      const d = n.createdAt?.toDate ? n.createdAt.toDate() : new Date();
      const diff = today - d; const diffDays = diff / oneDay;
      if (diffDays < 1 && today.getDate() === d.getDate()) groups.today.push(n);
      else if (diffDays < 7) groups.week.push(n);
      else if (diffDays < 30) groups.month.push(n);
      else groups.older.push(n);
    });

    const result = [];
    if (groups.today.length) result.push({ title: "Aujourd'hui", data: groups.today });
    if (groups.week.length) result.push({ title: 'Cette semaine', data: groups.week });
    if (groups.month.length) result.push({ title: 'Ce mois', data: groups.month });
    if (groups.older.length) result.push({ title: 'Plus tôt', data: groups.older });
    return result;
  };

  useEffect(() => {
    if (!visible || !gymId) return;
    const q = query(collection(db, 'gyms', gymId, 'notifications'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(q, (snap) => {
      const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setSections(groupNotifications(raw));
      setLoading(false);
    });
    return () => unsub();
  }, [visible, gymId]);

  useEffect(() => {
    if (visible && sections.length > 0) markNotificationsAsRead(gymId, sections);
  }, [visible, sections]);

  const renderNotification = ({ item }) => {
    let icon = <Heart size={10} color={theme.colors.text} fill={theme.colors.text} />;
    let bgColor = theme.colors.danger;

    if (item.type === 'comment') { icon = <MessageCircle size={10} color={theme.colors.text} fill={theme.colors.text} />; bgColor = theme.colors.info; } 
    else if (item.type === 'event_join') { icon = <Calendar size={10} color={theme.colors.text} fill={theme.colors.text} />; bgColor = theme.colors.primary; } 
    else if (item.type === 'poll_vote') { icon = <BarChart2 size={10} color={theme.colors.text} fill={theme.colors.text} />; bgColor = theme.colors.purple; }

    return (
      <View style={styles.notifItem}>
        <View style={styles.notifAvatar}>
          {item.userPhoto ? (
            <Image source={{ uri: item.userPhoto }} style={styles.notifAvatarImg} />
          ) : (
            <View style={styles.notifAvatarPlaceholder}><Text style={styles.notifAvatarText}>{item.userName?.[0]?.toUpperCase() || 'U'}</Text></View>
          )}
          <View style={[styles.notifIconBadge, { backgroundColor: bgColor }]}>{icon}</View>
        </View>
        <View style={styles.notifContent}>
          <Text style={styles.notifText}><Text style={styles.notifUser}>{item.userName} </Text>{item.content}</Text>
          <Text style={styles.notifTime}>{getTimeAgo(item.createdAt)}</Text>
        </View>
        {item.postMedia && <Image source={{ uri: item.postMedia }} style={styles.notifPostThumb} />}
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.activityOverlay}>
        <View style={styles.activityModalContent}>
          <View style={styles.activityHeader}>
            <Text style={styles.activityTitle}>Activité</Text>
            <TouchableOpacity onPress={onClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(item) => item.id}
              renderItem={renderNotification}
              renderSectionHeader={({ section: { title } }) => <Text style={styles.sectionHeaderTitle}>{title}</Text>}
              ListEmptyComponent={<View style={styles.emptyNotif}><Heart size={40} color="rgba(255,255,255,0.1)" /><Text style={styles.emptyNotifText}>Aucune activité récente.</Text></View>}
              contentContainerStyle={{ paddingBottom: 20, paddingHorizontal: 20 }}
              stickySectionHeadersEnabled={false}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

// --- MODAL CREATION ---
const CreatePostModal = ({ visible, onClose, gymId }) => {
  const [selectedType, setSelectedType] = useState('standard');
  const [content, setContent] = useState('');
  const [media, setMedia] = useState(null);
  const [uploading, setUploading] = useState(false);
  
  const [alertTitle, setAlertTitle] = useState('');
  const [scoreData, setScoreData] = useState({ teamA: '', scoreA: '', teamB: '', scoreB: '' });
  const [eventData, setEventData] = useState({ title: '', date: '', location: '' });
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  const resetForm = () => {
    setContent(''); setMedia(null); setSelectedType('standard'); setAlertTitle('');
    setScoreData({ teamA: '', scoreA: '', teamB: '', scoreB: '' });
    setEventData({ title: '', date: '', location: '' });
    setPollQuestion(''); setPollOptions(['', '']);
  };

  const handleClose = () => { resetForm(); onClose(); };

  const pickMedia = async () => {
    let r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, quality: 0.7 });
    if (!r.canceled) setMedia(r.assets[0]);
  };

  const handleAddOption = () => setPollOptions([...pollOptions, '']);
  const handleRemoveOption = (index) => setPollOptions(pollOptions.filter((_, i) => i !== index));
  const updateOption = (text, index) => { const newOpts = [...pollOptions]; newOpts[index] = text; setPollOptions(newOpts); };

  const getPreviewData = () => {
    return {
      id: 'preview', content: content || (selectedType === 'standard' ? 'Votre message ici...' : ''),
      mediaUrl: media ? media.uri : null, mediaType: media ? (media.type === 'video' ? 'video' : 'image') : null,
      category: selectedType, createdAt: new Date(), gymId: gymId, likes: [], commentCount: 0,
      ...(selectedType === 'alert' && { title: alertTitle.toUpperCase() || 'TITRE ALERTE' }),
      ...(selectedType === 'result' && { ...scoreData }),
      ...(selectedType === 'event' && { eventTitle: eventData.title, eventDate: eventData.date, eventLocation: eventData.location, participants: [] }),
      ...(selectedType === 'poll' && { pollQuestion, pollOptions: pollOptions.map((l) => ({ label: l, count: 0 })), totalVotes: 0, voters: [] }),
    };
  };

  const handlePublish = async () => {
    if (selectedType === 'poll' && (pollOptions.some((o) => !o.trim()) || !pollQuestion)) return Alert.alert('Incomplet', 'Remplissez la question et les options.');
    if (selectedType === 'alert' && !alertTitle) return Alert.alert('Incomplet', 'Titre requis.');
    if (!content && !media && selectedType === 'standard') return Alert.alert('Vide', 'Ajoutez du texte ou une image.');

    setUploading(true);
    try {
      const basePayload = { content, category: selectedType };
      if (selectedType === 'alert') basePayload.title = alertTitle.toUpperCase();
      if (selectedType === 'result') Object.assign(basePayload, scoreData);
      if (selectedType === 'event') Object.assign(basePayload, { eventTitle: eventData.title, eventDate: eventData.date, eventLocation: eventData.location });
      if (selectedType === 'poll') Object.assign(basePayload, { pollQuestion, pollOptions: pollOptions.map(label => ({ label, count: 0 })), totalVotes: 0, voters: [] });

      await createNewPost(gymId, basePayload, media);
      handleClose();
    } catch (e) { Alert.alert('Erreur', e.message); } 
    finally { setUploading(false); }
  };

  const renderFormContent = () => {
    switch (selectedType) {
      case 'alert':
        return (
          <View style={styles.formSection}>
            <Text style={styles.formLabel}>TITRE URGENT</Text>
            <TextInput style={[styles.inputField, { borderColor: theme.colors.danger, borderWidth: 1 }]} placeholder="EX: FERMETURE" placeholderTextColor={theme.colors.danger} value={alertTitle} onChangeText={setAlertTitle} />
          </View>
        );
      case 'result':
        return (
          <View style={styles.formSection}>
            <Text style={[styles.formLabel, { color: theme.colors.yellow }]}>SCORE</Text>
            <View style={styles.scoreInputs}>
              <View style={{ flex: 1, gap: 5 }}>
                <TextInput style={styles.inputField} placeholder="Équipe 1" placeholderTextColor="#666" value={scoreData.teamA} onChangeText={(t) => setScoreData({ ...scoreData, teamA: t })} />
                <TextInput style={styles.inputField} placeholder="0" keyboardType="numeric" placeholderTextColor="#666" value={scoreData.scoreA} onChangeText={(t) => setScoreData({ ...scoreData, scoreA: t })} />
              </View>
              <Text style={{ color: theme.colors.text, fontWeight: '900', fontSize: 18 }}>VS</Text>
              <View style={{ flex: 1, gap: 5 }}>
                <TextInput style={styles.inputField} placeholder="Équipe 2" placeholderTextColor="#666" value={scoreData.teamB} onChangeText={(t) => setScoreData({ ...scoreData, teamB: t })} />
                <TextInput style={styles.inputField} placeholder="0" keyboardType="numeric" placeholderTextColor="#666" value={scoreData.scoreB} onChangeText={(t) => setScoreData({ ...scoreData, scoreB: t })} />
              </View>
            </View>
          </View>
        );
      case 'event':
        return (
          <View style={styles.formSection}>
            <Text style={[styles.formLabel, { color: theme.colors.info }]}>ÉVÉNEMENT</Text>
            <TextInput style={[styles.inputField, { marginBottom: 8 }]} placeholder="Titre (ex: Tournoi Hiver)" placeholderTextColor="#666" value={eventData.title} onChangeText={(t) => setEventData({ ...eventData, title: t })} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[styles.inputField, { flex: 1 }]} placeholder="Date" placeholderTextColor="#666" value={eventData.date} onChangeText={(t) => setEventData({ ...eventData, date: t })} />
              <TextInput style={[styles.inputField, { flex: 1 }]} placeholder="Lieu" placeholderTextColor="#666" value={eventData.location} onChangeText={(t) => setEventData({ ...eventData, location: t })} />
            </View>
          </View>
        );
      case 'poll':
        return (
          <View style={styles.formSection}>
            <Text style={[styles.formLabel, { color: theme.colors.purple }]}>SONDAGE</Text>
            <TextInput style={[styles.inputField, { marginBottom: 12, fontWeight: '700' }]} placeholder="Question..." placeholderTextColor="#666" value={pollQuestion} onChangeText={setPollQuestion} />
            {pollOptions.map((opt, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <TextInput style={[styles.inputField, { flex: 1 }]} placeholder={`Option ${i + 1}`} placeholderTextColor="#666" value={opt} onChangeText={(t) => updateOption(t, i)} />
                {pollOptions.length > 2 && <TouchableOpacity onPress={() => handleRemoveOption(i)}><MinusCircle size={20} color={theme.colors.danger} /></TouchableOpacity>}
              </View>
            ))}
            <TouchableOpacity style={styles.addOptionBtn} onPress={handleAddOption}>
              <PlusCircle size={16} color={theme.colors.purple} />
              <Text style={{ color: theme.colors.purple, fontWeight: '700' }}>Ajouter une option</Text>
            </TouchableOpacity>
          </View>
        );
      default: return null;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Créer une publication</Text>
              <TouchableOpacity onPress={handleClose}><X size={24} color={theme.colors.text} /></TouchableOpacity>
            </View>
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeSelector}>
                {POST_TYPES.map((t) => (
                  <TouchableOpacity key={t.id} style={[styles.typeBtn, selectedType === t.id && { backgroundColor: t.color + '20', borderColor: t.color }]} onPress={() => setSelectedType(t.id)}>
                    <t.icon size={16} color={selectedType === t.id ? t.color : theme.colors.textDim} />
                    <Text style={[styles.typeBtnText, selectedType === t.id && { color: t.color }]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {renderFormContent()}
              <Text style={[styles.formLabel, { marginTop: 5 }]}>CONTENU</Text>
              <View style={styles.inputStack}>
                <TextInput style={styles.textInput} placeholder="Votre message..." placeholderTextColor="#555" multiline value={content} onChangeText={setContent} />
                <TouchableOpacity style={styles.mediaIconBtn} onPress={pickMedia}>
                  <ImageIcon size={20} color={media ? theme.colors.primary : theme.colors.textDim} />
                </TouchableOpacity>
              </View>
              <View style={styles.livePreviewContainer}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  <Eye size={14} color={theme.colors.primary} />
                  <Text style={styles.previewLabel}>APERÇU EN DIRECT</Text>
                </View>
                <PostCard post={getPreviewData()} gymId={gymId} />
              </View>
              <View style={{ height: 100 }} />
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.submitBtn} onPress={handlePublish} disabled={uploading}>
                {uploading ? <ActivityIndicator color={theme.colors.background} /> : <Text style={styles.submitText}>Publier</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// --- ECRAN PRINCIPAL ---
export default function GymFeedScreen() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [activityVisible, setActivityVisible] = useState(false);
  const [commentsModalVisible, setCommentsModalVisible] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [gymProfile, setGymProfile] = useState(null);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    getDoc(doc(db, 'gyms', user.uid)).then((snap) => { if (snap.exists()) setGymProfile(snap.data()); });

    const unsubPosts = onSnapshot(query(collection(db, 'gyms', user.uid, 'posts'), orderBy('createdAt', 'desc')), (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });

    const unsubNotifs = onSnapshot(query(collection(db, 'gyms', user.uid, 'notifications'), where('read', '==', false)), (snap) => {
      setUnreadCount(snap.size);
    });

    return () => { unsubPosts(); unsubNotifs(); };
  }, []);

  const openComments = (post) => { setSelectedPost(post); setCommentsModalVisible(true); };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={theme.colors.backgroundGradient} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Annonces</Text>
            <Text style={styles.headerSubtitle}>Mur du club</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => setActivityVisible(true)}>
              <Heart size={24} color={theme.colors.text} />
              {unreadCount > 0 && (
                <View style={styles.redBadge}><Text style={styles.redBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
              <PlusCircle size={24} color={theme.colors.background} />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 50 }} />
        ) : (
          <FlatList
            data={posts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <PostCard post={item} gymId={auth.currentUser?.uid} onOpenComments={openComments} gymProfile={gymProfile} />}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <CreatePostModal visible={modalVisible} onClose={() => setModalVisible(false)} gymId={auth.currentUser?.uid} />
        <ActivityModal visible={activityVisible} onClose={() => setActivityVisible(false)} gymId={auth.currentUser?.uid} />
        <CommentsViewModal visible={commentsModalVisible} onClose={() => setCommentsModalVisible(false)} post={selectedPost} gymId={auth.currentUser?.uid} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, marginBottom: 20 },
  headerTitle: { fontSize: 32, fontWeight: '800', color: theme.colors.text },
  headerSubtitle: { color: theme.colors.textDim, fontSize: 16, marginTop: 4 },
  iconBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: theme.colors.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, position: 'relative' },
  addBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  redBadge: { position: 'absolute', top: -5, right: -5, backgroundColor: theme.colors.danger, borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: theme.colors.background, zIndex: 10 },
  redBadgeText: { color: theme.colors.text, fontSize: 10, fontWeight: '800' },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  
  postCard: { backgroundColor: theme.colors.card, borderRadius: 24, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: theme.colors.border },
  postCardAlert: { backgroundColor: theme.colors.dangerTransparent, borderRadius: 24, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: theme.colors.danger },
  alertHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 69, 58, 0.3)' },
  alertTitle: { color: theme.colors.danger, fontSize: 16, fontWeight: '800', textTransform: 'uppercase' },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  adminAvatar: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.text, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  adminName: { color: theme.colors.text, fontWeight: '700', fontSize: 15 },
  postDate: { color: theme.colors.textDim, fontSize: 11 },
  headerStats: { flexDirection: 'row', gap: 8 },
  statPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'transparent' },
  statText: { fontSize: 10, fontWeight: '700' },
  categoryBadgeRow: { marginBottom: 16 },
  tagBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' },
  tagText: { fontSize: 9, fontWeight: '800', color: theme.colors.text },
  postContent: { color: 'rgba(255,255,255,0.9)', fontSize: 15, lineHeight: 22, marginBottom: 16 },
  
  scoreContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.border, borderRadius: 16, padding: 15, marginBottom: 16 },
  teamBox: { flex: 1, alignItems: 'center' },
  teamName: { color: theme.colors.text, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  scoreText: { color: theme.colors.yellow, fontSize: 24, fontWeight: '900' },
  versusBox: { width: 40, alignItems: 'center' },
  versusText: { color: theme.colors.textLight, fontSize: 12, fontWeight: '800' },
  
  eventContainer: { backgroundColor: 'rgba(0, 122, 255, 0.1)', borderRadius: 16, padding: 15, marginBottom: 16, gap: 8 },
  eventTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eventInfoText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500' },
  rsvpBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.border, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12 },
  rsvpBtnActive: { backgroundColor: theme.colors.info },
  rsvpText: { color: theme.colors.info, fontWeight: '700' },
  
  pollContainer: { gap: 10, marginBottom: 16 },
  pollQuestion: { color: theme.colors.text, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  pollOptionWrapper: { marginBottom: 6 },
  pollTrack: { height: 36, backgroundColor: theme.colors.border, borderRadius: 8, overflow: 'hidden' },
  pollFill: { height: '100%', backgroundColor: 'rgba(191, 90, 242, 0.4)' },
  pollContentRow: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12 },
  pollOptionText: { color: theme.colors.text, fontWeight: '600', fontSize: 13 },
  pollPercentText: { color: theme.colors.purple, fontWeight: '800', fontSize: 13 },
  totalVotesText: { color: theme.colors.textDim, fontSize: 11 },
  
  mediaContainer: { width: '100%', height: 220, borderRadius: 18, overflow: 'hidden', marginBottom: 16 },
  media: { width: '100%', height: '100%' },
  postFooter: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  likesLabel: { color: theme.colors.text, fontWeight: '700', fontSize: 14 },
  
  modalOverlay: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, height: '95%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '700' },
  typeSelector: { flexDirection: 'row', gap: 8, marginBottom: 15, maxHeight: 45 },
  typeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, marginRight: 8 },
  typeBtnText: { color: theme.colors.textDim, fontWeight: '600', fontSize: 12 },
  formSection: { marginBottom: 20, padding: 15, backgroundColor: theme.colors.border, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border },
  formLabel: { color: theme.colors.textLight, fontSize: 11, fontWeight: '700', marginBottom: 8, letterSpacing: 1 },
  inputStack: { position: 'relative' },
  textInput: { color: theme.colors.text, fontSize: 16, minHeight: 100, textAlignVertical: 'top', marginBottom: 10, backgroundColor: theme.colors.border, borderRadius: 16, padding: 15, paddingRight: 50 },
  mediaIconBtn: { position: 'absolute', right: 15, top: 15 },
  inputField: { backgroundColor: '#121212', borderRadius: 12, padding: 14, color: theme.colors.text, fontSize: 14 },
  scoreInputs: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addOptionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  livePreviewContainer: { marginTop: 20, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 20 },
  previewLabel: { color: theme.colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  modalFooter: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 15 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.primary, paddingHorizontal: 24, paddingVertical: 16, borderRadius: 16, width: '100%', justifyContent: 'center' },
  submitText: { color: theme.colors.background, fontWeight: '800', fontSize: 16 },
  
  activityOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  activityModalContent: { backgroundColor: theme.colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 0, height: '80%', width: '100%', paddingTop: 20 },
  activityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  activityTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  sectionHeaderTitle: { backgroundColor: theme.colors.background, color: theme.colors.text, fontSize: 15, fontWeight: '800', paddingVertical: 10, marginTop: 10 },
  notifItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  notifAvatar: { width: 44, height: 44, position: 'relative' },
  notifAvatarImg: { width: 44, height: 44, borderRadius: 22 },
  notifAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#222', justifyContent: 'center', alignItems: 'center' },
  notifAvatarText: { color: theme.colors.text, fontWeight: '700' },
  notifIconBadge: { position: 'absolute', bottom: -2, right: -2, width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#121212' },
  notifContent: { flex: 1 },
  notifText: { color: theme.colors.text, fontSize: 14, lineHeight: 18 },
  notifUser: { fontWeight: '700' },
  notifTime: { color: '#666', fontSize: 12, marginTop: 2 },
  notifPostThumb: { width: 44, height: 44, borderRadius: 6, backgroundColor: '#222' },
  emptyNotif: { alignItems: 'center', marginTop: 50, gap: 10 },
  emptyNotifText: { color: theme.colors.textDim, fontSize: 16 },
  commentItem: { flexDirection: 'row', marginBottom: 20, gap: 12 },
  commentAvatar: { width: 36, height: 36, borderRadius: 18 },
  commentBubble: { flex: 1 },
  commentUser: { color: theme.colors.text, fontWeight: '700', fontSize: 13, marginBottom: 2 },
  commentText: { color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 18 },
  commentDate: { color: theme.colors.textLight, fontSize: 11, marginTop: 4 },
  emptyText: { color: theme.colors.textLight, textAlign: 'center', marginTop: 30, fontStyle: 'italic', fontSize: 12 },
  expandedContainer: { marginTop: 15, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 10 },
  studentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.02)' },
  studentNameCompact: { color: theme.colors.text, fontSize: 13, fontWeight: '500' },
});
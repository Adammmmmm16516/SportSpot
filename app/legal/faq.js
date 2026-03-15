/* ========================= app/legal/faq.js ========================= */
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
  MessageCircleQuestion
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  TextInput,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';

// IMPORT THEME
import { theme } from '../../src/theme/theme';

// Activation des animations sur Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// --- DONNÉES COMPLÈTES DE LA FAQ ---
const FAQ_DATA = [
  // CATÉGORIE : GÉNÉRAL
  {
    id: 'gen_1',
    category: 'Général',
    question: "Qu'est-ce que l'offre Partner+ ?",
    answer: "L'offre Partner+ est un abonnement premium qui vous permet d'accéder à l'ensemble du réseau de salles partenaires SportSpot, avec des cours inclus et des statistiques avancées.",
  },
  {
    id: 'gen_2',
    category: 'Général',
    question: 'Comment contacter le support technique ?',
    answer: "Vous pouvez nous contacter directement via les Paramètres > Nous contacter, ou envoyer un e-mail à support@sportspot.com. Nous répondons généralement sous 24h ouvrées.",
  },
  
  // CATÉGORIE : ABONNEMENT
  {
    id: 'sub_1',
    category: 'Abonnement',
    question: 'Comment modifier ou annuler mon abonnement ?',
    answer: "Rendez-vous dans vos Paramètres > Mon Abonnement. Vous pourrez y changer de formule. Toute annulation prendra effet à la fin de votre cycle de facturation en cours.",
  },
  {
    id: 'sub_2',
    category: 'Abonnement',
    question: 'Les prélèvements sont-ils automatiques ?',
    answer: "Oui, si vous avez souscrit à une formule payante, le prélèvement s'effectue automatiquement chaque mois à la date d'anniversaire de votre souscription.",
  },
  {
    id: 'sub_3',
    category: 'Abonnement',
    question: 'Comment mettre à jour ma carte bancaire ?',
    answer: "Vous pouvez modifier vos informations de facturation depuis les Paramètres > Mon Abonnement > Gérer les moyens de paiement.",
  },

  // CATÉGORIE : RÉSERVATIONS
  {
    id: 'res_1',
    category: 'Réservations',
    question: 'Comment annuler ma présence à un cours ?',
    answer: "Allez dans l'onglet 'Ma journée', cliquez sur la séance prévue et sélectionnez 'Absent' ou 'Annuler'. Merci de le faire au moins 2 heures à l'avance par respect pour les autres membres.",
  },
  {
    id: 'res_2',
    category: 'Réservations',
    question: "Combien de temps à l'avance puis-je réserver un cours ?",
    answer: "La plupart des salles ouvrent leurs réservations 7 jours à l'avance, mais cela peut varier selon le règlement spécifique de chaque club.",
  },
  {
    id: 'res_3',
    category: 'Réservations',
    question: "Que se passe-t-il si j'arrive en retard ?",
    answer: "Les coachs peuvent marquer votre statut comme 'Retard' ou 'Absent'. Des absences répétées non justifiées peuvent entraîner une suspension temporaire des réservations.",
  },

  // CATÉGORIE : ACCÈS / PASS
  {
    id: 'acc_1',
    category: 'Accès',
    question: "Où se trouve mon QR Code d'accès (Pass) ?",
    answer: "Si vous avez une offre active, votre QR Code (Pass) se trouve directement sur la fiche de votre salle de sport, dans l'onglet 'Mon Pass'.",
  },
  {
    id: 'acc_2',
    category: 'Accès',
    question: 'Comment pointer ma présence à la salle ?',
    answer: "Présentez simplement votre QR Code dynamique (Pass) à l'accueil du club ou au portique d'entrée. Votre présence sera automatiquement validée dans vos statistiques.",
  },
  {
    id: 'acc_3',
    category: 'Accès',
    question: "Que faire si mon QR Code ne s'affiche pas ?",
    answer: "Vérifiez que vous êtes bien connecté à Internet (le QR Code se met à jour toutes les minutes). Si le problème persiste, relancez l'application.",
  },

  // CATÉGORIE : COMPTE / PROFIL
  {
    id: 'cpt_1',
    category: 'Compte',
    question: 'Puis-je partager mon compte avec un ami ?',
    answer: "Non, les comptes sont strictement personnels. Le QR code d'accès est lié à votre profil. Tout partage de compte entraînera une suspension immédiate.",
  },
  {
    id: 'cpt_2',
    category: 'Compte',
    question: 'Comment rendre mon profil privé ?',
    answer: "Allez dans Paramètres > Sécurité & Confidentialité et activez l'option 'Profil Privé'. Les autres membres ne pourront plus voir votre activité ni votre profil.",
  },
  {
    id: 'cpt_3',
    category: 'Compte',
    question: 'Pourquoi les coachs voient-ils mes données de santé ?',
    answer: "Le partage de votre poids et de votre taille permet aux coachs d'adapter les séances de coaching privé. Vous pouvez désactiver ce partage dans Paramètres > Sécurité & Confidentialité.",
  },
  {
    id: 'cpt_4',
    category: 'Compte',
    question: 'Comment supprimer définitivement mon compte ?',
    answer: "Rendez-vous dans les Paramètres, tout en bas de la page, cliquez sur 'Supprimer mon compte'. Attention, cette action effacera irrémédiablement toutes vos données et statistiques.",
  },
];

const CATEGORIES = ['Toutes', 'Général', 'Abonnement', 'Réservations', 'Accès', 'Compte'];

// --- COMPOSANT QUESTION (ACCORDÉON) ---
const FaqItem = ({ item, isExpanded, onPress }) => {
  return (
    <View style={styles.faqCard}>
      <TouchableOpacity 
        style={styles.faqHeader} 
        onPress={onPress} 
        activeOpacity={0.7}
      >
        <Text style={[styles.questionText, isExpanded && { color: theme.colors.primary }]}>
          {item.question}
        </Text>
        <View style={styles.iconWrapper}>
          {isExpanded ? (
            <ChevronUp size={20} color={theme.colors.primary} />
          ) : (
            <ChevronDown size={20} color={theme.colors.textDim} />
          )}
        </View>
      </TouchableOpacity>
      
      {isExpanded && (
        <View style={styles.answerContainer}>
          <Text style={styles.answerText}>{item.answer}</Text>
        </View>
      )}
    </View>
  );
};

// --- ECRAN PRINCIPAL FAQ ---
export default function FaqScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Toutes');
  const [expandedId, setExpandedId] = useState(null);

  const toggleExpand = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // Filtrage intelligent (Recherche texte + Catégorie)
  const filteredFaq = FAQ_DATA.filter((item) => {
    const matchesSearch = item.question.toLowerCase().includes(search.toLowerCase()) || 
                          item.answer.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = activeCategory === 'Toutes' || item.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={theme.colors.backgroundGradient}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safe}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Centre d'aide</Text>
          <View style={{ width: 44 }} /> 
        </View>

        {/* SEARCH BAR */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Search size={20} color={theme.colors.textDim} />
            <TextInput
              style={styles.searchInput}
              placeholder="Quelle est votre question ?"
              placeholderTextColor={theme.colors.textDim}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Text style={{ color: theme.colors.textDim, fontWeight: '700' }}>X</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* CATÉGORIES (Design premium "Chips transparents") */}
        <View style={styles.categoriesWrapper}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.categoriesScroll}
          >
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryChip,
                    isActive && styles.categoryChipActive
                  ]}
                  onPress={() => setActiveCategory(cat)}
                >
                  <Text 
                    style={[
                      styles.categoryText, 
                      isActive && styles.categoryTextActive
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* LISTE DES QUESTIONS */}
        <ScrollView 
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {filteredFaq.length > 0 ? (
            filteredFaq.map((item) => (
              <FaqItem 
                key={item.id} 
                item={item} 
                isExpanded={expandedId === item.id} 
                onPress={() => toggleExpand(item.id)} 
              />
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <MessageCircleQuestion size={48} color={theme.colors.border} />
              <Text style={styles.emptyText}>Aucun résultat trouvé.</Text>
              <Text style={styles.emptySubText}>Essayez d'autres mots-clés.</Text>
            </View>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  
  searchContainer: { paddingHorizontal: 20, marginBottom: 16 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    height: 50,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: { flex: 1, color: theme.colors.text, fontSize: 16, marginLeft: 10 },

  categoriesWrapper: { marginBottom: 16, height: 44 },
  categoriesScroll: { paddingHorizontal: 20, gap: 8 },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: theme.colors.border,
    borderWidth: 1,
    borderColor: 'transparent',
    justifyContent: 'center',
  },
  categoryChipActive: {
    backgroundColor: theme.colors.primaryTransparent,
    borderColor: theme.colors.primary,
  },
  categoryText: { color: theme.colors.textDim, fontWeight: '600', fontSize: 13 },
  categoryTextActive: { color: theme.colors.primary, fontWeight: '700' },

  listContent: { paddingHorizontal: 20, gap: 12 },
  faqCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  questionText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    paddingRight: 10,
  },
  iconWrapper: {
    width: 30,
    alignItems: 'flex-end',
  },
  answerContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.03)',
  },
  answerText: {
    color: theme.colors.textDim,
    fontSize: 14,
    lineHeight: 22,
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
  },
  emptyText: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubText: {
    color: theme.colors.textDim,
    fontSize: 14,
    marginTop: 4,
  },
});
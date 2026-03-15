/* ========================= app/legal/cgu.js ========================= */
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowLeft, Shield, FileText, User, Store, CheckCircle } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CGUScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('users'); // 'users' or 'gyms'

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#050505', '#121212', '#1E1E1E']}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safe}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft color="#FFF" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Conditions Générales</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* TABS SWITCHER */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'users' && styles.activeTab]}
            onPress={() => setActiveTab('users')}
          >
            <User size={16} color={activeTab === 'users' ? '#000' : '#FFF'} />
            <Text style={[styles.tabText, activeTab === 'users' && styles.activeTabText]}>
              Utilisateurs
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'gyms' && styles.activeTab]}
            onPress={() => setActiveTab('gyms')}
          >
            <Store size={16} color={activeTab === 'gyms' ? '#000' : '#FFF'} />
            <Text style={[styles.tabText, activeTab === 'gyms' && styles.activeTabText]}>
              Salles Partenaires
            </Text>
          </TouchableOpacity>
        </View>

        {/* CONTENT */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.legalBlock}>
            <View style={styles.lastUpdateBadge}>
              <Text style={styles.lastUpdateText}>Dernière mise à jour : 10 Février 2026</Text>
            </View>

            {activeTab === 'users' ? (
              <>
                <Section title="1. Objet du Service">
                  <Text style={styles.paragraph}>
                    Sport Spot est une plateforme numérique de mise en relation permettant aux
                    utilisateurs de découvrir des infrastructures sportives, de suivre leurs
                    performances et d'interagir avec la communauté.
                  </Text>
                  <View style={styles.highlightBox}>
                    <Shield size={18} color="#34C759" style={{ marginTop: 2 }} />
                    <Text style={styles.highlightText}>
                      Sport Spot{' '}
                      <Text style={{ fontWeight: 'bold' }}>n'est pas une salle de sport</Text> ni un
                      organisateur d'événements sportifs. Nous agissons en tant qu'intermédiaire
                      technique.
                    </Text>
                  </View>
                </Section>

                <Section title="2. Abonnement Membership">
                  <Text style={styles.paragraph}>
                    L'abonnement "Sport Spot Membership" (19€/mois) offre :
                  </Text>
                  <BulletPoint text="Un accès simplifié au réseau de salles partenaires." />
                  <BulletPoint text="Un quota défini de séances mensuelles (ex: 4 séances)." />
                  <BulletPoint text="Des fonctionnalités de suivi avancées." />
                  <Text style={[styles.paragraph, { marginTop: 10 }]}>
                    L'abonnement est sans engagement et renouvelable tacitement. Tout mois commencé
                    est dû. L'accès effectif aux salles dépend des horaires et conditions propres à
                    chaque partenaire.
                  </Text>
                </Section>

                <Section title="3. Santé et Sécurité">
                  <Text style={styles.paragraph}>
                    L'utilisateur reconnaît pratiquer une activité sportive sous sa propre
                    responsabilité. Il lui appartient de vérifier son aptitude médicale auprès d'un
                    médecin.
                  </Text>
                  <Text style={styles.paragraph}>
                    Sport Spot décline toute responsabilité en cas de blessure survenue dans une
                    salle partenaire. La responsabilité incombe à l'établissement d'accueil ou à
                    l'utilisateur.
                  </Text>
                </Section>

                <Section title="4. Données Personnelles">
                  <Text style={styles.paragraph}>
                    Vos données (performances, localisation, profil) sont utilisées pour améliorer
                    votre expérience. Elles ne sont jamais revendues à des tiers publicitaires.
                    Conformément au RGPD, vous disposez d'un droit d'accès et de suppression via les
                    réglages de l'application.
                  </Text>
                </Section>
              </>
            ) : (
              <>
                <Section title="1. Relation Partenaire (B2B)">
                  <Text style={styles.paragraph}>
                    Sport Spot fournit aux Salles Partenaires une solution SaaS (Software as a
                    Service) incluant visibilité, outils de gestion et statistiques.
                  </Text>
                  <Text style={styles.paragraph}>
                    La Salle reste seule responsable de la prestation sportive, de la sécurité de
                    ses locaux et de l'accueil des membres Sport Spot.
                  </Text>
                </Section>

                <Section title="2. Offres et Tarification">
                  <View style={styles.tierRow}>
                    <Text style={styles.tierName}>Interaction (39€/HT)</Text>
                    <Text style={styles.tierDesc}>Visibilité simple & Messagerie.</Text>
                  </View>
                  <View style={styles.tierRow}>
                    <Text style={styles.tierName}>Partner+ (69€/HT)</Text>
                    <Text style={styles.tierDesc}>Apport d'affaires & Membership intégré.</Text>
                  </View>
                  <View style={styles.tierRow}>
                    <Text style={styles.tierName}>Stats Pro (119€/HT)</Text>
                    <Text style={styles.tierDesc}>Analytics avancées & Pilotage.</Text>
                  </View>
                  <Text style={[styles.paragraph, { marginTop: 10 }]}>
                    Les abonnements sont facturés mensuellement via Stripe. Les factures sont
                    disponibles directement dans l'espace Pro.
                  </Text>
                </Section>

                <Section title="3. Programme Membership">
                  <Text style={styles.paragraph}>
                    En adhérant au programme Partner+, la salle accepte d'accueillir les membres
                    Sport Spot selon les modalités définies (Drop-in).
                  </Text>
                  <Text style={styles.paragraph}>
                    Sport Spot agit comme apporteur d'affaires et ne garantit pas un volume minimum
                    de fréquentation.
                  </Text>
                </Section>

                <Section title="4. Résiliation">
                  <Text style={styles.paragraph}>
                    Les offres sont sans engagement de durée. La résiliation peut s'effectuer à tout
                    moment depuis l'espace administrateur, prenant effet à la fin de la période de
                    facturation en cours.
                  </Text>
                </Section>
              </>
            )}

            <View style={styles.footer}>
              <Text style={styles.footerText}>Édité par Sport Spot SAS</Text>
              <Text style={styles.footerText}>Hébergé par Google Firebase</Text>
              <Text style={styles.footerText}>Paiements sécurisés par Stripe</Text>
            </View>
            <View style={{ height: 50 }} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// --- COMPONENTS ---
const Section = ({ title, children }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {children}
  </View>
);

const BulletPoint = ({ text }) => (
  <View style={styles.bulletRow}>
    <View style={styles.bulletDot} />
    <Text style={styles.bulletText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },

  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    margin: 20,
    borderRadius: 15,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  activeTab: { backgroundColor: '#34C759' },
  tabText: { color: 'rgba(255,255,255,0.6)', fontWeight: '600', fontSize: 14 },
  activeTabText: { color: '#000', fontWeight: '700' },

  content: { paddingHorizontal: 20 },
  legalBlock: { paddingBottom: 40 },

  lastUpdateBadge: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 20,
  },
  lastUpdateText: { color: 'rgba(255,255,255,0.4)', fontSize: 11 },

  section: { marginBottom: 25 },
  sectionTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  paragraph: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 22, marginBottom: 10 },

  highlightBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    padding: 15,
    borderRadius: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.2)',
  },
  highlightText: { color: '#FFF', fontSize: 13, lineHeight: 20, flex: 1 },

  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6, paddingLeft: 10 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34C759',
    marginTop: 8,
    marginRight: 10,
  },
  bulletText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 22, flex: 1 },

  tierRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    paddingVertical: 12,
  },
  tierName: { color: '#34C759', fontWeight: '700', fontSize: 14 },
  tierDesc: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },

  footer: { alignItems: 'center', marginTop: 20, gap: 5 },
  footerText: { color: 'rgba(255,255,255,0.3)', fontSize: 12 },
});

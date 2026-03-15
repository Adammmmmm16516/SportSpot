/* ========================= src/components/GymMap.js ========================= */
import React from 'react';
import { StyleSheet, View, Text, Image, Platform, Dimensions } from 'react-native';
import MapView, { Marker, Callout, PROVIDER_GOOGLE, PROVIDER_DEFAULT } from 'react-native-maps';
import { useRouter } from 'expo-router';
import { Dumbbell, ChevronRight, Star } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

// Style JSON pour mettre la carte en mode sombre (Dark Mode)
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#d59563' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#263c3f' }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ color: '#6b9a76' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#38414e' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#212a37' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca5b3' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#746855' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#1f2835' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#f3d19c' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#2f3948' }] },
  {
    featureType: 'transit.station',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#17263c' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#515c6d' }] },
  { featureType: 'water', elementType: 'labels.text.stroke', stylers: [{ color: '#17263c' }] },
];

export default function GymMap({ gyms }) {
  const router = useRouter();

  // 1. Fonction pour normaliser les coordonnées (Tableau API Gouv -> Objet Map)
  const getNormalizedCoords = (gym) => {
    if (!gym.coordinates) return null;

    // Cas 1 : Format API Gouv [Longitude, Latitude]
    if (Array.isArray(gym.coordinates) && gym.coordinates.length === 2) {
      return {
        latitude: gym.coordinates[1], // Attention : GeoJSON met la Latitude en 2ème !
        longitude: gym.coordinates[0],
      };
    }

    // Cas 2 : Format Standard { latitude, longitude }
    if (gym.coordinates.latitude && gym.coordinates.longitude) {
      return gym.coordinates;
    }

    return null;
  };

  // 2. On filtre pour ne garder que les salles valides
  const validGyms = gyms.filter((g) => getNormalizedCoords(g) !== null);

  // 3. Centre par défaut (Paris) ou sur la première salle valide
  const initialRegion = {
    latitude: validGyms.length > 0 ? getNormalizedCoords(validGyms[0]).latitude : 48.8566,
    longitude: validGyms.length > 0 ? getNormalizedCoords(validGyms[0]).longitude : 2.3522,
    latitudeDelta: 0.1,
    longitudeDelta: 0.1,
  };

  return (
    <View style={styles.container}>
      <MapView
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        style={styles.map}
        initialRegion={initialRegion}
        customMapStyle={DARK_MAP_STYLE}
        showsUserLocation={true}
        showsMyLocationButton={true}
      >
        {validGyms.map((gym) => {
          const coords = getNormalizedCoords(gym);
          return (
            <Marker key={gym.id} coordinate={coords} title={gym.gymName}>
              {/* MARQUEUR PERSONNALISÉ (LOGO ROND) */}
              <View style={styles.markerContainer}>
                <View style={styles.markerBubble}>
                  {gym.logoUrl ? (
                    <Image source={{ uri: gym.logoUrl }} style={styles.markerImage} />
                  ) : (
                    <Dumbbell size={16} color="#000" />
                  )}
                </View>
                <View style={styles.markerArrow} />
              </View>

              {/* BULLE D'INFO AU CLIC (CALLOUT) */}
              <Callout tooltip onPress={() => router.push(`/gym-details/${gym.id}`)}>
                <View style={styles.calloutContainer}>
                  <View style={styles.calloutHeader}>
                    <Text style={styles.calloutTitle} numberOfLines={1}>
                      {gym.gymName}
                    </Text>
                    <View style={styles.ratingBadge}>
                      <Star size={10} color="#000" fill="#000" />
                      <Text style={styles.ratingText}>{gym.rating || '5.0'}</Text>
                    </View>
                  </View>
                  <Text style={styles.calloutAddress} numberOfLines={1}>
                    {gym.address}
                  </Text>
                  <View style={styles.calloutBtn}>
                    <Text style={styles.calloutBtnText}>Voir la salle</Text>
                    <ChevronRight size={12} color="#FFF" />
                  </View>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    overflow: 'hidden',
    borderRadius: 20,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  // Style du Marqueur sur la carte
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 50,
    height: 60,
  },
  markerBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#34C759', // Vert de l'app
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
    overflow: 'hidden',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  markerImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  markerArrow: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 0,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#34C759',
    marginTop: -2,
    elevation: 5,
  },
  // Style de la bulle d'info (Callout)
  calloutContainer: {
    width: 200,
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 5,
  },
  calloutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  calloutTitle: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 2,
  },
  ratingText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '800',
  },
  calloutAddress: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    marginBottom: 8,
  },
  calloutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#34C759',
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  calloutBtnText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '700',
  },
});

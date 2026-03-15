/* ========================= tests/gym.test.js ========================= */

// Fonction utilitaire extraite de ton code (Feed) pour le test
const getTimeAgo = (timestamp) => {
  if (!timestamp) return "À l'instant";
  const now = new Date();
  const date = new Date(timestamp);
  const diff = (now - date) / 1000;

  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} j`;
};

describe('Gym Logic Utilities', () => {
  describe('getTimeAgo', () => {
    it('Retourne "À l\'instant" pour moins d une minute', () => {
      const now = new Date();
      expect(getTimeAgo(now)).toBe("À l'instant");
    });

    it('Retourne le bon nombre de minutes', () => {
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
      expect(getTimeAgo(fiveMinAgo)).toBe('5 min');
    });

    it('Retourne le bon nombre d heures', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      expect(getTimeAgo(twoHoursAgo)).toBe('2 h');
    });
  });

  // Simulation d'un filtre de membres (logique présente dans students.js)
  describe('Member Filtering', () => {
    const mockMembers = [
      { id: 1, userData: { firstName: 'Adam', lastName: 'Dev' }, status: 'active' },
      { id: 2, userData: { firstName: 'John', lastName: 'Doe' }, status: 'pending' },
      { id: 3, userData: { firstName: 'Claire', lastName: 'Gym' }, status: 'active' },
    ];

    it('Filtre correctement par recherche', () => {
      const search = 'cla';
      const filtered = mockMembers.filter((m) =>
        `${m.userData.firstName} ${m.userData.lastName}`
          .toLowerCase()
          .includes(search.toLowerCase())
      );
      expect(filtered.length).toBe(1);
      expect(filtered[0].userData.firstName).toBe('Claire');
    });
  });
});

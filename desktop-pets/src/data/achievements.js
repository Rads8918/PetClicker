export const ACHIEVEMENTS = [
  {
    id: 'first_click',
    name: 'Primer clic',
    desc: 'Haz tu primer clic',
    condition: (stats) => (Number(stats?.totalClicks) || 0) >= 1,
    pointsBonus: 10,
  },
  {
    id: 'typist',
    name: 'Mecanografo',
    desc: '1000 teclas pulsadas',
    condition: (stats) => (Number(stats?.totalKeys) || 0) >= 1000,
    pointsBonus: 100,
  },
  {
    id: 'modifier_master',
    name: 'Multitarea',
    desc: 'Pulsa 3 modificadores en menos de 5 segundos',
    condition: (_stats, recentModifiers) =>
      Array.isArray(recentModifiers) && recentModifiers.length >= 3,
    pointsBonus: 50,
  },
  {
    id: 'collector',
    name: 'Coleccionista',
    desc: 'Instala 4 mascotas',
    condition: (stats) => (stats?.installedPets?.length || 0) >= 4,
    pointsBonus: 200,
  },
  {
    id: 'fashionista',
    name: 'Estilo',
    desc: 'Aplica 3 skins distintas',
    condition: (stats) => (Number(stats?.totalSkinsApplied) || 0) >= 3,
    pointsBonus: 150,
  },
]

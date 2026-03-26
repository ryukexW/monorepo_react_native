-- ==========================================================================
-- Voir Ensemble – Seed the 6 service categories
-- ==========================================================================

insert into public.services (category, label, description, icon) values
  (
    'transport',
    'Transport',
    'Accompagnement pour les trajets quotidiens : transports en commun, rendez-vous medicaux, courses.',
    'car'
  ),
  (
    'lecture',
    'Lecture',
    'Aide a la lecture de documents administratifs, courrier, etiquettes et autres supports ecrits.',
    'book-open'
  ),
  (
    'loisirs',
    'Loisirs',
    'Accompagnement pour les sorties culturelles, promenades, evenements et activites recreatives.',
    'music'
  ),
  (
    'soutien_social',
    'Soutien social',
    'Ecoute, compagnie et aide au maintien du lien social au quotidien.',
    'heart'
  ),
  (
    'sport',
    'Sport',
    'Accompagnement pour la pratique sportive adaptee : marche, natation, course a pied, salle de sport.',
    'activity'
  ),
  (
    'assistance_numerique',
    'Assistance numerique',
    'Aide a l''utilisation d''outils numeriques : smartphone, ordinateur, applications, internet.',
    'monitor'
  )
on conflict (category) do nothing;

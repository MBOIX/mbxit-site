// Agenda de prise de rendez-vous : affiche les créneaux libres décrits dans
// disponibilites.json et reporte le créneau choisi dans le formulaire.
(() => {
  'use strict';

  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const JOURS_AFFICHES_AU_DEPART = 3;
  const DEBUT_APRES_MIDI = 13 * 60;
  const MESSAGES = {
    champs: 'Le formulaire est incomplet : vérifiez votre nom, votre email et la case de consentement.',
    envoi: "L'envoi a échoué. Écrivez-moi directement par email ou appelez-moi.",
  };

  const agenda = document.getElementById('agenda');
  const champCreneau = document.getElementById('creneau');

  afficherMessageDeRetour();
  preselectionnerFormation();
  if (agenda && champCreneau) {
    chargerDisponibilites(agenda.dataset.source).then(afficherAgenda).catch(signalerEchec);
  }

  function afficherMessageDeRetour() {
    const erreur = new URLSearchParams(location.search).get('erreur');
    const zone = document.getElementById('message-formulaire');
    if (zone && MESSAGES[erreur]) {
      zone.textContent = MESSAGES[erreur];
      zone.hidden = false;
    }
  }

  function preselectionnerFormation() {
    const formation = new URLSearchParams(location.search).get('formation');
    const liste = document.getElementById('formation');
    if (formation && liste && [...liste.options].some((option) => option.value === formation)) {
      liste.value = formation;
    }
  }

  async function chargerDisponibilites(source) {
    const reponse = await fetch(source, { cache: 'no-store' });
    if (!reponse.ok) {
      throw new Error(`Disponibilités indisponibles (${reponse.status})`);
    }
    return reponse.json();
  }

  function signalerEchec(erreur) {
    console.error(erreur);
    agenda.innerHTML = '<p>Le calendrier ne peut pas être affiché. Indiquez le créneau souhaité dans le formulaire ci-dessous.</p>';
  }

  function afficherAgenda(disponibilites) {
    const jours = joursDisponibles(disponibilites);
    if (jours.length === 0) {
      agenda.innerHTML = '<p>Aucun créneau libre dans les prochaines semaines. Proposez une date dans le formulaire ci-dessous.</p>';
      return;
    }
    agenda.textContent = '';
    jours.forEach((jour, rang) => agenda.append(blocJour(jour, rang >= JOURS_AFFICHES_AU_DEPART)));
    if (jours.length > JOURS_AFFICHES_AU_DEPART) {
      agenda.append(boutonVoirPlus());
    }
  }

  function joursDisponibles(disponibilites) {
    const jours = [];
    const indisponibles = new Set(disponibilites.jours_indisponibles);
    const pris = new Set(disponibilites.creneaux_pris);
    for (let decalage = disponibilites.delai_minimum_jours; decalage <= disponibilites.horizon_jours; decalage += 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() + decalage);
      const cle = cleDate(date);
      const plages = disponibilites.plages_hebdomadaires[JOURS[date.getDay()]] || [];
      if (cle < disponibilites.premier_jour || indisponibles.has(cle)) {
        continue;
      }
      const heures = plages
        .flatMap((plage) => decouper(plage, disponibilites.duree_minutes))
        .filter((heure) => !pris.has(`${cle}T${heure}`));
      if (heures.length > 0) {
        jours.push({ date, heures });
      }
    }
    return jours;
  }

  function cleDate(date) {
    const mois = String(date.getMonth() + 1).padStart(2, '0');
    const jour = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mois}-${jour}`;
  }

  function decouper([debut, fin], dureeMinutes) {
    const heures = [];
    for (let minute = enMinutes(debut); minute + dureeMinutes <= enMinutes(fin); minute += dureeMinutes) {
      heures.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`);
    }
    return heures;
  }

  function enMinutes(heure) {
    const [heures, minutes] = heure.split(':').map(Number);
    return heures * 60 + minutes;
  }

  function blocJour(jour, masque) {
    const libelle = jour.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const bloc = document.createElement('fieldset');
    bloc.className = 'agenda__jour';
    bloc.hidden = masque;
    const legende = document.createElement('legend');
    legende.textContent = libelle;
    bloc.append(legende);
    jour.heures.forEach((heure, rang) => {
      if (rang > 0 && enMinutes(heure) >= DEBUT_APRES_MIDI && enMinutes(jour.heures[rang - 1]) < DEBUT_APRES_MIDI) {
        bloc.append(coupure());
      }
      bloc.append(boutonCreneau(`${libelle} à ${heure}`, heure));
    });
    return bloc;
  }

  // Sépare visuellement le matin de l'après-midi.
  function coupure() {
    const element = document.createElement('span');
    element.className = 'agenda__coupure';
    return element;
  }

  function boutonCreneau(valeur, heure) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'agenda__creneau';
    bouton.textContent = heure;
    bouton.setAttribute('aria-pressed', 'false');
    bouton.addEventListener('click', () => choisir(bouton, valeur));
    return bouton;
  }

  function choisir(bouton, valeur) {
    agenda.querySelectorAll('[aria-pressed="true"]').forEach((autre) => autre.setAttribute('aria-pressed', 'false'));
    bouton.setAttribute('aria-pressed', 'true');
    champCreneau.value = valeur;
    document.getElementById('nom').focus();
  }

  function boutonVoirPlus() {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'bouton bouton--secondaire';
    bouton.textContent = 'Voir plus de dates';
    bouton.addEventListener('click', () => {
      agenda.querySelectorAll('.agenda__jour[hidden]').forEach((jour) => { jour.hidden = false; });
      bouton.remove();
    });
    return bouton;
  }
})();

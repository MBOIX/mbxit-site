<?php
// Reçoit le formulaire de contact et l'envoie par email au formateur.
// Aucun service tiers : l'envoi passe par la messagerie de l'hébergement.
declare(strict_types=1);

const DESTINATAIRE = 'formation@mbxit.fr';
const PAGE_FORMULAIRE = '/contact.html';
const PAGE_CONFIRMATION = '/merci.html';

function rediriger(string $chemin): never
{
    header('Location: ' . $chemin, true, 303);
    exit;
}

/** Lit un champ sur une seule ligne : les retours chariot sont retirés pour interdire l'injection d'en-têtes. */
function champ(string $nom, int $longueurMaximale): string
{
    $valeur = trim((string) ($_POST[$nom] ?? ''));
    $valeur = preg_replace('/[\r\n\t]+/', ' ', $valeur) ?? '';
    return mb_substr($valeur, 0, $longueurMaximale);
}

function message(): string
{
    $valeur = trim((string) ($_POST['message'] ?? ''));
    return mb_substr(str_replace("\r", '', $valeur), 0, 3000);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    rediriger(PAGE_FORMULAIRE);
}

// Champ piège invisible : seul un robot le remplit. On répond comme si tout allait bien.
if (champ('site_web', 200) !== '') {
    rediriger(PAGE_CONFIRMATION);
}

$nom = champ('nom', 120);
$email = champ('email', 160);
$consentement = champ('consentement', 3) === 'oui';

if ($nom === '' || !$consentement || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    rediriger(PAGE_FORMULAIRE . '?erreur=champs#formulaire');
}

$lignes = [
    'Nom : ' . $nom,
    'Entreprise : ' . champ('societe', 120),
    'Email : ' . $email,
    'Téléphone : ' . champ('telephone', 30),
    'Canal préféré : ' . champ('canal', 60),
    'Créneau souhaité : ' . champ('creneau', 120),
    'Formation : ' . champ('formation', 80),
    'Participants : ' . champ('participants', 4),
    '',
    'Besoin :',
    message(),
];

$sujet = mb_encode_mimeheader('Demande d\'appel de cadrage - ' . $nom, 'UTF-8');
$enTetes = implode("\r\n", [
    'From: ' . DESTINATAIRE,
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
]);

$envoye = mail(DESTINATAIRE, $sujet, implode("\n", $lignes), $enTetes);

if (!$envoye) {
    error_log('contact.php : échec de l\'envoi de la demande de ' . $email);
    rediriger(PAGE_FORMULAIRE . '?erreur=envoi#formulaire');
}

rediriger(PAGE_CONFIRMATION);

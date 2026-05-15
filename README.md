# Coiffure Rendez-Vous

Salon barbershop / coiffure : prise de rendez-vous côté client, gestion et validation côté admin. Stockage JSON local (aucune base de données npm).

---

## English

### Install

```bash
npm install
```

### Run

```bash
node server.js
```

By default the app listens on port **3000** (override with environment variable `PORT`).

### URLs

- **Client site:** [http://localhost:3000](http://localhost:3000)
- **Admin dashboard:** [http://localhost:3000/admin](http://localhost:3000/admin)

### Shop open / closed (manual)

There is **no** automatic schedule for opening hours on the public site. The admin controls availability with a toggle (**Shop is OPEN** / **Shop is CLOSED**) in **Admin → Paramètres**. The value is stored in `config.json` as `"shopOpen": true|false`.

When the shop is **closed**, visitors see a clear banner and the booking form is disabled. The API also rejects new bookings (`POST /api/bookings` returns **403**).

### Salon settings (admin only)

In **Admin → Paramètres**, you can edit and save (via **`POST /admin/settings`** with header `X-Admin-Password`):

- Salon name, address, phone  
- Instagram, Facebook, TikTok, Google Maps URLs (leave empty to hide on the homepage footer)  
- **Quote of the day** (hero tagline on the homepage)  
- **About** text (homepage section)

The password field **`adminPassword`** in `config.json` is never returned by the public API.

### Services & prices

Services are stored in **`services.json`**. Admins add, edit, or delete entries from **Admin → Services & tarifs**. The homepage shows a price list built from this file.

### Bookings & admin notes

Clients submit requests (`pending`). Admins can **approve** or **reject** with an optional **internal note** (visible only in the admin table). Notes can also be saved separately. Admins can **change status** at any time (pending / approved / rejected) from a dropdown on each row; switching to **approved** or **pending** checks that the time slot is not already taken by another active booking.

Each row includes a **WhatsApp** button (when a phone number is present) that opens a pre-filled message with the client name, date, and time.

### Data files

| File | Role |
|------|------|
| `config.json` | Salon settings, `shopOpen`, `workingHours`, `slotDurationMinutes`, `adminPassword` |
| `bookings.json` | All booking records (including `adminNote` for staff) |
| `services.json` | Services list (`name`, `price`) |

Files are created or normalized on startup where needed.

### API (reference)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/config` | — | Public configuration (no `adminPassword`) |
| GET | `/api/services` | — | List services / prices |
| GET | `/api/slots?date=YYYY-MM-DD` | — | Available slots for that date |
| POST | `/api/bookings` | — | Create booking (`pending`). Fails if shop closed |
| GET | `/api/bookings` | `X-Admin-Password` | List all bookings |
| PATCH | `/api/bookings/:id` | `X-Admin-Password` | Body: `{ "status"?, "adminNote"? }` (at least one field) |
| POST | `/admin/settings` | `X-Admin-Password` | JSON body: settings fields to merge into `config.json` |
| POST | `/admin/services` | `X-Admin-Password` | Body: `{ "name", "price" }` — create service |
| PUT | `/admin/services/:id` | `X-Admin-Password` | Body: `{ "name"?, "price"? }` — update |
| DELETE | `/admin/services/:id` | `X-Admin-Password` | Delete service |

### Frontend

- **Fonts:** Google Fonts — *Playfair Display* (headings), *Inter* (body)  
- **Palette:** deep charcoal `#1a1a2e`, gold accent `#c9a84c`, off-white `#f5f0e8`  
- **Layout:** mobile-first, hover states, light scroll reveal on homepage sections  

### Tech stack

- Node.js + Express  
- JSON persistence with `fs` (Windows-friendly, no native DB build)  
- Static frontend: HTML, CSS, vanilla JavaScript in `public/`

---

## Français

### Installation

```bash
npm install
```

### Lancer le serveur

```bash
node server.js
```

Port par défaut : **3000** (modifiable avec la variable d'environnement `PORT`).

### Adresses utiles

- **Site public :** [http://localhost:3000](http://localhost:3000)  
- **Tableau de bord admin :** [http://localhost:3000/admin](http://localhost:3000/admin)

### Ouverture / fermeture du salon (manuelle)

Le site **ne** ferme **pas** automatiquement selon l’heure. L’administrateur utilise un interrupteur (**Boutique OUVERTE** / **Boutique FERMÉE**) dans **Admin → Paramètres**. La valeur est enregistrée dans `config.json` : `"shopOpen": true|false`.

Si le salon est **fermé**, un bandeau s’affiche sur la page d’accueil et le formulaire de réservation est désactivé. L’API refuse aussi les nouvelles demandes (`POST /api/bookings`, réponse **403**).

### Paramètres du salon (admin)

Dans **Admin → Paramètres**, vous pouvez modifier et enregistrer (via **`POST /admin/settings`** avec l’en-tête `X-Admin-Password`) :

- Nom du salon, adresse, téléphone  
- Liens Instagram, Facebook, TikTok, Google Maps (champ vide = masqué dans le pied de page)  
- **Citation / message vedette** (sous le nom sur la page d’accueil)  
- Texte **À propos** (section dédiée sur la page d’accueil)

Le champ **`adminPassword`** dans `config.json` n’est jamais renvoyé par l’API publique.

### Services et tarifs

Les prestations sont enregistrées dans **`services.json`**. L’admin ajoute, modifie ou supprime des lignes depuis **Admin → Services & tarifs**. La page d’accueil affiche une liste tarifaire à partir de ce fichier.

### Réservations et notes internes

Les clients envoient une demande (`pending`). L’admin peut **approuver** ou **refuser** avec une **note interne** optionnelle (visible uniquement dans le tableau admin). Les notes peuvent aussi être enregistrées seules. Un menu **Changer le statut** permet de passer d’un état à l’autre ; si vous repassez une réservation en **approuvé** ou **en attente**, le créneau est vérifié pour éviter un doublon avec une autre réservation active.

Un bouton **WhatsApp** (si un numéro est renseigné) ouvre une conversation avec un message prérempli (nom, date, heure).

### Fichiers de données

| Fichier | Rôle |
|---------|------|
| `config.json` | Paramètres du salon, `shopOpen`, `workingHours`, `slotDurationMinutes`, `adminPassword` |
| `bookings.json` | Toutes les réservations (y compris `adminNote` pour l’équipe) |
| `services.json` | Liste des services (`name`, `price`) |

Les fichiers sont créés ou complétés au démarrage si nécessaire.

### API (référence)

| Méthode | Chemin | Auth | Description |
|---------|--------|------|-------------|
| GET | `/api/config` | — | Configuration publique (sans `adminPassword`) |
| GET | `/api/services` | — | Liste des services et prix |
| GET | `/api/slots?date=AAAA-MM-JJ` | — | Créneaux libres pour la date |
| POST | `/api/bookings` | — | Nouvelle demande (`pending`). Refusé si salon fermé |
| GET | `/api/bookings` | `X-Admin-Password` | Liste des réservations |
| PATCH | `/api/bookings/:id` | `X-Admin-Password` | Corps : `{ "status"?, "adminNote"? }` (au moins un champ) |
| POST | `/admin/settings` | `X-Admin-Password` | JSON : champs à fusionner dans `config.json` |
| POST | `/admin/services` | `X-Admin-Password` | Corps : `{ "name", "price" }` — création |
| PUT | `/admin/services/:id` | `X-Admin-Password` | Corps : `{ "name"?, "price"? }` — mise à jour |
| DELETE | `/admin/services/:id` | `X-Admin-Password` | Suppression |

### Interface

- **Polices :** Google Fonts — *Playfair Display* (titres), *Inter* (texte)  
- **Couleurs :** charcoal `#1a1a2e`, or `#c9a84c`, off-white `#f5f0e8`  
- **Mise en page :** mobile d’abord, effets au survol, apparition légère au défilement sur l’accueil  

### Pile technique

- Node.js + Express  
- Persistance JSON via `fs` (adapté à Windows, sans compilation de module base de données)  
- Front statique : HTML, CSS, JavaScript dans `public/`

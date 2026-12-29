import type { Lang } from "./i18n.ts";
import { GALLERY_CATEGORY_LABELS } from "./types.ts";

// Server-side (API) messages are authored in English across the libs; this map
// localises them once at the response boundary so every endpoint speaks the
// visitor's language without threading a translator through the domain code.
const SQ_BY_EN: Record<string, string> = {
  "That service is not available.": "Ky shërbim nuk është i disponueshëm.",
  "Please choose a valid specialist.": "Ju lutemi zgjidhni një specialist të vlefshëm.",
  "Please check the booking details.": "Ju lutemi kontrolloni të dhënat e rezervimit.",
  "We could not find that business.": "Nuk e gjetëm atë biznes.",
  "Please choose a service.": "Ju lutemi zgjidhni një shërbim.",
  "Please check the highlighted fields.": "Ju lutemi kontrolloni fushat e shënuara.",
  "Sorry, that time was just taken or is no longer available. Please choose another time.":
    "Na vjen keq, ai orar sapo u zë ose nuk është më i disponueshëm. Ju lutemi zgjidhni një orar tjetër.",
  "Sorry, that time was just taken. Please choose another time slot.":
    "Na vjen keq, ai orar sapo u zë. Ju lutemi zgjidhni një orar tjetër.",
  "Please enter your full name.": "Ju lutemi shkruani emrin dhe mbiemrin tuaj.",
  "Enter a valid phone number, e.g. +383 44 123 456.": "Shkruani një numër telefoni të vlefshëm, p.sh. +383 44 123 456.",
  "Enter a valid email address.": "Shkruani një adresë email të vlefshme.",
  "Please choose a valid date.": "Ju lutemi zgjidhni një datë të vlefshme.",
  "Please choose a time.": "Ju lutemi zgjidhni një orar.",
  "That specialist is not available for this service.": "Ky specialist nuk ofron këtë shërbim.",
  "Please check the form.": "Ju lutemi kontrolloni formularin.",
  "Enter the booking reference from your confirmation.": "Shkruani referencën e rezervimit nga konfirmimi juaj.",
  "Enter the email address used for the booking.": "Shkruani adresën email të përdorur për rezervimin.",
  "We could not find a booking with that reference and email. Please check the details and try again.":
    "Nuk gjetëm asnjë rezervim me atë referencë dhe email. Ju lutemi kontrolloni të dhënat dhe provoni përsëri.",
  "Booking not found.": "Rezervimi nuk u gjet.",
  "This appointment is already cancelled.": "Ky takim tashmë është anuluar.",
  "Completed appointments cannot be cancelled online.": "Takimet e përfunduara nuk mund të anulohen online.",
  "This appointment has been cancelled.": "Ky takim është anuluar.",
  "Completed appointments cannot be rescheduled.": "Takimet e përfunduara nuk mund të riplanifikohen.",
  "Please choose a valid date and time.": "Ju lutemi zgjidhni një datë dhe orar të vlefshëm.",
  "That specialist is not available for the selected time. Choose another time or specialist.":
    "Ky specialist nuk është i lirë në orarin e zgjedhur. Zgjidhni një orar ose specialist tjetër.",
  "Please choose a date in the future.": "Ju lutemi zgjidhni një datë në të ardhmen.",
  "Please choose a preferred time.": "Ju lutemi zgjidhni një orar të preferuar.",
  "Please choose a different date or time than your current appointment.":
    "Ju lutemi zgjidhni një datë ose orar të ndryshëm nga takimi juaj aktual.",
  "Invalid request.": "Kërkesë e pavlefshme.",
  "Invalid request body.": "Përmbajtja e kërkesës është e pavlefshme.",
  "Business not found.": "Biznesi nuk u gjet.",
  "Appointment not found.": "Takimi nuk u gjet.",
  "Unknown action.": "Veprim i panjohur.",
  "Reschedule request not found.": "Kërkesa për riplanifikim nuk u gjet.",
  "This request has already been handled.": "Kjo kërkesë tashmë është trajtuar.",
  "The original service no longer exists. Reschedule the appointment manually or decline the request.":
    "Shërbimi origjinal nuk ekziston më. Riplanifikoni takimin manualisht ose refuzoni kërkesën.",
  "Only pending or confirmed appointments can be rescheduled.":
    "Vetëm takimet në pritje ose të konfirmuara mund të riplanifikohen.",
  "The requested time is no longer available. Decline the request or reschedule the appointment manually.":
    "Orari i kërkuar nuk është më i disponueshëm. Refuzoni kërkesën ose riplanifikoni takimin manualisht.",
  "Unknown appointment action.": "Veprim i panjohur për takimin.",
  "Please sign in to continue.": "Ju lutemi identifikohuni për të vazhduar.",
  "Invalid identifier.": "Identifikues i pavlefshëm.",
  "Something went wrong. Please try again.": "Diçka shkoi keq. Ju lutemi provoni përsëri.",
  "Business name must be at least 2 characters.": "Emri i biznesit duhet të ketë të paktën 2 karaktere.",
  "Headline is too short.": "Titulli është shumë i shkurtër.",
  "Opening and closing times must use HH:MM.": "Orari i hapjes dhe mbylljes duhet të jetë në formatin HH:MM.",
  "Closing time must be later than opening time on every open day.":
    "Orari i mbylljes duhet të jetë më i vonë se orari i hapjes për çdo ditë të hapur.",
  "Each closed date must be a valid date.": "Çdo datë mbylljeje duhet të jetë një datë e vlefshme.",
  "You can add up to 80 closed dates.": "Mund të shtoni deri në 80 data mbylljeje.",
  "Slot interval must be between 5 and 120 minutes.": "Intervali i orareve duhet të jetë mes 5 dhe 120 minutash.",
  "Advance booking window must be between 1 and 365 days.":
    "Periudha e rezervimit në avancë duhet të jetë mes 1 dhe 365 ditësh.",
  "Minimum notice must be between 0 and 72 hours.": "Njoftimi minimal duhet të jetë mes 0 dhe 72 orësh.",
  "Category name must be at least 2 characters.": "Emri i kategorisë duhet të ketë të paktën 2 karaktere.",
  "A category with this name already exists.": "Një kategori me këtë emër ekziston tashmë.",
  "Category not found.": "Kategoria nuk u gjet.",
  "This category still has services. Move or delete those services first.":
    "Kjo kategori ka ende shërbime. Fillimisht zhvendosni ose fshini ato shërbime.",
  "Service name must be at least 2 characters.": "Emri i shërbimit duhet të ketë të paktën 2 karaktere.",
  "Please choose a category.": "Ju lutemi zgjidhni një kategori.",
  "Enter a valid price (0 or more).": "Shkruani një çmim të vlefshëm (0 ose më shumë).",
  "Duration must be between 5 and 600 minutes.": "Kohëzgjatja duhet të jetë mes 5 dhe 600 minutash.",
  "Please upload a JPG, PNG or WebP image.": "Ju lutemi ngarkoni një imazh JPG, PNG ose WebP.",
  "Invalid staff selection.": "Zgjedhje e pavlefshme e stafit.",
  "One of the selected specialists does not belong to this business.":
    "Njëri nga specialistët e zgjedhur nuk i përket këtij biznesi.",
  "Service not found.": "Shërbimi nuk u gjet.",
  "This service has upcoming appointments. Deactivate it instead, or cancel/reschedule those appointments first.":
    "Ky shërbim ka takime të ardhshme. Çaktivizojeni në vend të kësaj, ose fillimisht anuloni ose riplanifikoni ato takime.",
  "Name must be at least 2 characters.": "Emri duhet të ketë të paktën 2 karaktere.",
  "Please upload a JPG, PNG or WebP photo.": "Ju lutemi ngarkoni një foto JPG, PNG ose WebP.",
  "Invalid services selection.": "Zgjedhje e pavlefshme e shërbimeve.",
  "Invalid working hours.": "Orar pune i pavlefshëm.",
  "Each weekday can only have one working interval.": "Çdo ditë e javës mund të ketë vetëm një interval pune.",
  "Working hours must use valid HH:MM times, with the end after the start.":
    "Orari i punës duhet të përdorë kohë të vlefshme HH:MM, me fundin pas fillimit.",
  "Invalid breaks.": "Pushime të pavlefshme.",
  "Each break needs a weekday and valid times (end after start).":
    "Çdo pushim kërkon një ditë të javës dhe kohë të vlefshme (fundi pas fillimit).",
  "A maximum of 40 recurring breaks is allowed.": "Lejohen deri në 40 pushime të përsëritura.",
  "Invalid days off.": "Ditë pushimi të pavlefshme.",
  "Each day off needs a valid date.": "Çdo ditë pushimi kërkon një datë të vlefshme.",
  "For a partial day off, enter both a start and end time (or leave both empty for the full day).":
    "Për një ditë të pjesshme pushimi, shkruani orarin e fillimit dhe të fundit (ose lërini bosh për gjithë ditën).",
  "Time-off hours must be valid, with the end after the start.":
    "Orari i pushimit duhet të jetë i vlefshëm, me fundin pas fillimit.",
  "A maximum of 100 time-off entries is allowed.": "Lejohen deri në 100 shënime pushimi.",
  "Team member not found.": "Anëtari i ekipit nuk u gjet.",
  "This team member has appointment history. Turn off “Active” instead to keep their records.":
    "Ky anëtar i ekipit ka historik takimesh. Fikni “Aktiv” në vend të kësaj për të ruajtur të dhënat.",
  "Give this photo a short title.": "Jepini kësaj fotoje një titull të shkurtër.",
  "Choose or enter a category.": "Zgjidhni ose shkruani një kategori.",
  "Gallery item not found.": "Elementi i galerisë nuk u gjet.",
  "Enter the customer's name.": "Shkruani emrin e klientit.",
  "Testimonial must be at least 10 characters.": "Vlerësimi duhet të ketë të paktën 10 karaktere.",
  "Rating must be between 1 and 5.": "Vlerësimi duhet të jetë mes 1 dhe 5.",
  "Testimonial not found.": "Vlerësimi nuk u gjet.",
  "Choose an image file to upload.": "Zgjidhni një skedar imazhi për ngarkim.",
  "Images must be 4 MB or smaller.": "Imazhet duhet të jenë 4 MB ose më të vogla.",
  "The uploaded file is empty.": "Skedari i ngarkuar është bosh.",
  "Only JPG, PNG and WebP images are supported.": "Mbështeten vetëm imazhet JPG, PNG dhe WebP.",
  "Too many sign-in attempts. Please wait a few minutes.":
    "Shumë përpjekje për identifikim. Ju lutemi prisni disa minuta.",
  "Too many sign-in attempts for this account. Please wait a few minutes.":
    "Shumë përpjekje për identifikim për këtë llogari. Ju lutemi prisni disa minuta.",
  "Incorrect email or password.": "Email ose fjalëkalim i pasaktë.",
  "Enter your email address.": "Shkruani adresën tuaj email.",
  "Enter your password.": "Shkruani fjalëkalimin tuaj.",
  "Invalid upload request.": "Kërkesë ngarkimi e pavlefshme.",
  "Unknown reschedule request action.": "Veprim i panjohur për kërkesën e riplanifikimit.",
  "Too many attempts. Please wait a few minutes and try again.":
    "Shumë përpjekje. Ju lutemi prisni disa minuta dhe provoni përsëri.",
  "Too many booking attempts. Please wait a few minutes and try again.":
    "Shumë përpjekje rezervimi. Ju lutemi prisni disa minuta dhe provoni përsëri.",
  "Image not found.": "Imazhi nuk u gjet.",
  "Parking location not found.": "Vendparkimi nuk u gjet.",
  "Enter a name for this parking location.": "Shkruani një emër për këtë vendparkim.",
  "Enter a valid latitude between -90 and 90.": "Shkruani një gjerësi gjeografike të vlefshme mes -90 dhe 90.",
  "Enter a valid longitude between -180 and 180.": "Shkruani një gjatësi gjeografike të vlefshme mes -180 dhe 180.",
  "Enter both latitude and longitude, or leave both empty.": "Shkruani edhe gjerësinë edhe gjatësinë gjeografike, ose lërini të dyja bosh.",
  "Number of parking spaces must be between 0 and 500.": "Numri i vendeve të parkimit duhet të jetë mes 0 dhe 500.",
};

const SQ_PROFILE_LABELS: Record<string, string> = {
  "Map link": "Lidhja e hartës",
  "Instagram link": "Lidhja Instagram",
  "Facebook link": "Lidhja Facebook",
  "TikTok link": "Lidhja TikTok",
  "Hero image": "Fotoja kryesore",
  "About image": "Fotoja e faqes Rreth nesh",
  "Shop exterior photo": "Fotoja e hyrjes së dyqanit",
  "Parking photo": "Fotoja e parkingut",
  "Primary colour": "Ngjyra primare",
  "Accent colour": "Ngjyra e theksit",
  "Background colour": "Ngjyra e sfondit",
  "Surface colour": "Ngjyra e sipërfaqes",
  "Text colour": "Ngjyra e tekstit",
  "Muted text colour": "Ngjyra e tekstit të zbehtë",
};

const SQ_BOOKING_STATUS: Record<string, string> = {
  pending: "në pritje",
  confirmed: "i konfirmuar",
  cancelled: "i anuluar",
  completed: "i përfunduar",
};

const SQ_PAST_VERB: Record<string, string> = {
  confirmed: "konfirmuar",
  rejected: "refuzuar",
  completed: "përfunduar",
  cancelled: "anuluar",
};

const SQ_GALLERY_CATEGORY: Record<string, string> = {
  Nails: "Thonj",
  Haircuts: "Prerje flokësh",
  "Hair Coloring": "Ngjyrosje flokësh",
  Styling: "Stilim",
  Treatments: "Trajtime",
  Facials: "Trajtime fytyre",
  Massage: "Masazh",
  Makeup: "Makeup",
};

export function galleryCategoryLabel(category: string, lang: Lang): string {
  const en = GALLERY_CATEGORY_LABELS[category] ?? category;
  return lang === "sq" ? (SQ_GALLERY_CATEGORY[en] ?? en) : en;
}

export function translateServerMessage(message: string, lang: Lang): string {
  if (lang !== "sq" || !message) return message;
  const exact = SQ_BY_EN[message];
  if (exact) return exact;

  const withinDays = message.match(/^Please choose a date within the next (\d+) days\.$/);
  if (withinDays) return `Ju lutemi zgjidhni një datë brenda ${withinDays[1]} ditëve të ardhshme.`;

  const transition = message.match(/^This appointment is (\w+) and cannot be (\w+)\.$/);
  if (transition && SQ_BOOKING_STATUS[transition[1]] && SQ_PAST_VERB[transition[2]]) {
    return `Ky takim është ${SQ_BOOKING_STATUS[transition[1]]} dhe nuk mund të ${SQ_PAST_VERB[transition[2]]}.`;
  }

  const link = message.match(/^(.+) link must start with https:\/\/ or http:\/\/\.$/);
  if (link && SQ_PROFILE_LABELS[`${link[1]} link`]) {
    return `${SQ_PROFILE_LABELS[`${link[1]} link`]} duhet të fillojë me https:// ose http://.`;
  }
  const image = message.match(/^(.+) must be an uploaded image\.$/);
  if (image && SQ_PROFILE_LABELS[image[1]]) {
    return `${SQ_PROFILE_LABELS[image[1]]} duhet të jetë një imazh i ngarkuar.`;
  }
  const colour = message.match(/^(.+) must be a 6-digit hex colour \(e\.g\. #5b4636\)\.$/);
  if (colour && SQ_PROFILE_LABELS[colour[1]]) {
    return `${SQ_PROFILE_LABELS[colour[1]]} duhet të jetë një ngjyrë heksadecimale me 6 shifra (p.sh. #5b4636).`;
  }
  return message;
}

export function translateFieldErrors(
  fieldErrors: Record<string, string> | undefined,
  lang: Lang,
): Record<string, string> | undefined {
  if (!fieldErrors || lang !== "sq") return fieldErrors;
  const translated: Record<string, string> = {};
  for (const [field, message] of Object.entries(fieldErrors)) {
    translated[field] = translateServerMessage(message, lang);
  }
  return translated;
}

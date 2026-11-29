'use strict';
// Used for baked page copy and for text that appears after a visitor makes a choice.
function formatClubText(value) {
  if (typeof value !== 'string') return value;
  const nbsp = '\u00a0';
  return value
    .replace(/(?<=\d)[ \u00a0\u202f]*%/gu, '\u202f%')
    .replace(/"([^"\n]+)"/gu, '«$1»')
    .replace(/“([^”\n]+)”/gu, '«$1»')
    .replace(
      /(?<=\d)[ \u00a0]+(?=(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L}))/giu,
      nbsp,
    )
    .replace(/(?<=\d)[ \u00a0](?=\d{3}(?!\d))/gu, '\u202f')
    .replace(/(?<=\d)-(?=(?:е|х|й|я|го|ые|ое|ом|ым|му|ый)(?!\p{L}))/giu, '\u2011')
    .replace(/(?<!\p{L})л\.[ \u00a0]+с\./giu, 'л.' + nbsp + 'с.')
    .replace(
      /(?<=\d)[ \u00a0]+(?=(?:₽|%|м²|л\.|см|м|мин|с\.|час[а-я]*|минут[а-я]*|лет|год[ауе]?|года|гг\.|этап[а-я]*|очк[а-я]*|пилот[а-я]*|участник[а-я]*|человек|мест[а-я]*|практик[а-я]*)(?![\p{L}\p{N}]))/giu,
      nbsp,
    )
    .replace(/(?<=\d[‑-](?:е|х|й|я|го|ых))[ \u00a0]+(?=(?:ДМС|этап|мест|сезон|класс))/giu, nbsp)
    .replace(/(?<!\p{L})(№|стр\.|корп\.|вл\.|ул\.|г\.|д\.|лист|сезон)[ \u00a0]+(?=\d)/giu, '$1' + nbsp)
    .replace(/(?<!\p{L})(стадион)[ \u00a0]+(?=«)/giu, '$1' + nbsp)
    .replace(/[ \u00a0]+(?=[—·](?:\s|$))/gu, nbsp)
    .replace(
      /(?<![\p{L}\p{N}\-])(в|во|с|со|к|ко|у|о|об|обо|и|а|я|но|да|на|по|из|из-за|из-под|от|до|за|без|для|не|ни|при|под|над|про|между|через|перед|безо)[ \t\u00a0]+(?=\S)/giu,
      '$1' + nbsp,
    )
    .replace(/[ \u00a0]+(бы|же|ли|ль|ж|б)(?![\p{L}\p{N}-])/giu, nbsp + '$1');
}
if (typeof module !== 'undefined' && module.exports) module.exports = formatClubText;

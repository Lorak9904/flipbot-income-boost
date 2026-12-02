import { getCurrentLanguage } from '@/components/language-utils';

export function getHomepageListingExamples(bag) {
  const pl = getCurrentLanguage() === 'pl';
  const chair = {
    itemName: pl ? 'Dębowy fotel' : 'Oak lounge chair',
    description: pl ? 'Rama z litego dębu i oliwkowe obicie. Niewielkie ślady używania na podłokietnikach.' : 'Solid oak frame with an olive upholstered seat. Light wear on the arms.',
    category: pl ? 'Dom › Meble › Fotele' : 'Home › Furniture › Armchairs',
    photo: '/homepage/motion-chair.webp',
    selected: ['OLX', 'Facebook Marketplace'],
    attributes: pl ? ['Dąb', 'Oliwkowy', 'Fotel', 'Dobry'] : ['Oak', 'Olive', 'Lounge chair', 'Good'],
  };
  const headphones = {
    itemName: pl ? 'Bezprzewodowe słuchawki nauszne' : 'Wireless over-ear headphones',
    description: pl ? 'Grafitowe słuchawki z miękkimi nausznikami i regulowanym pałąkiem.' : 'Charcoal wireless headphones with padded earcups and an adjustable headband.',
    category: pl ? 'Elektronika › Audio › Słuchawki' : 'Electronics › Audio › Headphones',
    photo: '/homepage/motion-headphones.webp',
    selected: ['eBay', 'Allegro'],
    attributes: pl ? ['Bezprzewodowe', 'Grafitowy', 'Nauszne', 'Bardzo dobry'] : ['Wireless', 'Charcoal', 'Over-ear', 'Very good'],
    firstLabel: pl ? 'Łączność' : 'Connection',
  };
  return [
    { ...bag, selected: ['OLX', 'Vinted'] },
    ...[chair, headphones].map(item => ({
      ...bag,
      ...item,
      draftTitle: item.itemName,
      originalImageSrc: item.photo,
      imageSrc: item.photo,
      imageSrcSet: undefined,
      imageAlt: item.itemName,
      simulatedEnhancement: true,
      attributes: bag.attributes.map((attribute, index) => ({
        label: index === 0 && item.firstLabel ? item.firstLabel : attribute.label,
        value: item.attributes[index],
      })),
    })),
  ];
}

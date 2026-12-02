import { getCurrentLanguage } from '@/components/language-utils';

export function getHomepageListingExamples(bag) {
  const pl = getCurrentLanguage() === 'pl';
  const chair = {
    itemName: pl ? 'Fotel bujany z giętego drewna' : 'Bentwood rocking chair',
    description: pl ? 'Plecionka na siedzisku i oparciu. Na ciemnych drewnianych płozach widać drobne przetarcia.' : 'Woven cane seat and back. The dark wooden runners have light scuffs along their edges.',
    category: pl ? 'Dom › Meble › Fotele' : 'Home › Furniture › Armchairs',
    originalImageSrc: '/homepage/bentwood-rocker-original.webp',
    imageSrc: '/homepage/bentwood-rocker-enhanced.webp',
    selected: ['OLX', 'Facebook Marketplace'],
    attributes: pl ? ['Gięte drewno', 'Ciemnobrązowy', 'Fotel bujany', 'Dobry'] : ['Bentwood', 'Dark brown', 'Rocking chair', 'Good'],
  };
  const headphones = {
    itemName: pl ? 'Bezprzewodowe słuchawki nauszne' : 'Wireless over-ear headphones',
    description: pl ? 'Grafitowe słuchawki z miękkimi nausznikami i regulowanym pałąkiem.' : 'Charcoal wireless headphones with padded earcups and an adjustable headband.',
    category: pl ? 'Elektronika › Audio › Słuchawki' : 'Electronics › Audio › Headphones',
    originalImageSrc: '/homepage/headphones-original.webp',
    imageSrc: '/homepage/headphones-enhanced.webp',
    selected: ['eBay', 'Allegro'],
    attributes: pl ? ['Bezprzewodowe', 'Grafitowy', 'Nauszne', 'Bardzo dobry'] : ['Wireless', 'Charcoal', 'Over-ear', 'Very good'],
    firstLabel: pl ? 'Łączność' : 'Connection',
  };
  const jacket = {
    itemName: pl ? 'Skórzana kurtka vintage' : 'Vintage leather jacket',
    description: pl ? 'Ciemnobrązowa kurtka lotnicza z haftowaną naszywką. Skóra ma przetarcia, a w jednym ze ściągaczy przy rękawie jest mała dziurka.' : 'Dark brown flight jacket with an embroidered patch. The leather is scuffed and one ribbed cuff has a small hole.',
    category: pl ? 'Odzież › Okrycia wierzchnie › Kurtki skórzane' : 'Clothing › Outerwear › Leather jackets',
    originalImageSrc: '/homepage/leather-jacket-floor.webp',
    imageSrc: '/homepage/leather-jacket-hanger.webp',
    selected: ['Vinted', 'eBay'],
    attributes: pl ? ['Skóra', 'Ciemnobrązowy', 'Lotnicza', 'Zadowalający'] : ['Leather', 'Dark brown', 'Flight jacket', 'Fair'],
  };
  return [
    { ...bag, selected: ['OLX', 'Vinted'] },
    ...[chair, headphones, jacket].map(item => ({
      ...bag,
      ...item,
      draftTitle: item.itemName,
      imageSrcSet: undefined,
      imageAlt: item.itemName,
      squarePhoto: true,
      attributes: bag.attributes.map((attribute, index) => ({
        label: index === 0 && item.firstLabel ? item.firstLabel : attribute.label,
        value: item.attributes[index],
      })),
    })),
  ];
}

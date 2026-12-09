// Portrait stock, two columns of landscape A6 cards, duplex about the long edge.
export const stock = { width: 320, height: 450, weight: 250 };
export const cardWidth = 148;
export const cardHeight = 105;

export const cardsPerPage = 8;

export function duplexPages(fronts, backs) {
  if (fronts.length !== backs.length || fronts.length % 2) {
    throw new Error('Expected complete two-card rows of matching front and back faces.');
  }
  const pages = [];
  for (let i = 0; i < fronts.length; i += cardsPerPage) {
    const front = fronts.slice(i, i + cardsPerPage);
    pages.push(front, front.map((_, slot) => backs[i + (slot ^ 1)]));
  }
  return pages;
}

export function sheetGeometry(stock) {
  const left = (stock.width - 2 * cardWidth) / 2;
  const top = (stock.height - 4 * cardHeight) / 2;
  const right = stock.width - left;
  const bottom = stock.height - top;
  const cuts = [];
  // Keep guides for all shared cuts in the waste strips.
  for (const x of [left, left + cardWidth, right]) {
    cuts.push([x, top - 7, x, top - 2], [x, bottom + 2, x, bottom + 7]);
  }
  for (let row = 0; row <= 4; row++) {
    const y = top + row * cardHeight;
    cuts.push([left - 7, y, left - 2, y], [right + 2, y, right + 7, y]);
  }
  const x = stock.width / 2 - 60;
  const y = top - 6;
  const ruler = [[x, y, x + 40, y], [x, y - 2, x, y], [x + 40, y - 2, x + 40, y]];
  return { left, top, cuts, ruler, label: [x + 43, y] };
}

export function marksSvg(stock) {
  const { cuts, ruler, label } = sheetGeometry(stock);
  const path = segments => segments.map(([x, y, a, b]) => `M${x} ${y}L${a} ${b}`).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="press-marks" width="${stock.width}mm" height="${stock.height}mm" viewBox="0 0 ${stock.width} ${stock.height}" aria-label="40 mm"><g fill="none" stroke="#222" stroke-width=".15"><path d="${path(cuts)}"/><path class="ruler" d="${path(ruler)}"/></g><text x="${label[0]}" y="${label[1]}" font-family="Arial,sans-serif" font-size="2.8">40 mm</text></svg>`;
}

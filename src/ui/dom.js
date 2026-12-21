const $ = (id) => document.getElementById(id);
let C = $('arena').getContext('2d');
export { $, C };

export function withCanvas(ctx, draw) {
  const previous = C;
  C = ctx;
  try {
    return draw();
  } finally {
    C = previous;
  }
}

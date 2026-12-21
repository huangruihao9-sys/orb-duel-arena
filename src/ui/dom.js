const $ = (id) => document.getElementById(id),
  C = $('arena').getContext('2d'),
  slots = [$('p1'), $('p2'), $('p3')];

export { $, C, slots };

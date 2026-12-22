const ITEMS_PER_PAGE_DEFAULT = 10;
const PAGE_DEFAULT = 1;
const SORT_RULE_DEFAULT = 'date';
const SORT_ORDER_DEFAULT = 'desc';

const puzzles = [];

function updateURL() {
  const uri = urlParams.toString();
  window.history.replaceState({}, '', window.location.pathname + (uri ? "?" + uri : ""));
}

function paginate(current, max) {
  if (!current || !max) return null;

  current = Math.max(1, Math.min(current, max));

  let prev = current === 1 ? null : current - 1;
  let next = current === max ? null : current + 1;

  if (max <= 9) {
    let items = [];
    for (let i = 1; i <= max; i++) items.push(i);
    return { current, prev, next, items };
  }

  let items = [1];

  let left = Math.max(2, current - 2);
  let right = Math.min(max - 1, current + 2);

  if (current <= 4) {
    right = Math.min(max - 1, 7);
  } else if (current >= max - 3) {
    left = Math.max(2, max - 6);
  }

  if (left === 3) left = 2;
  if (right === max - 2) right = max - 1;

  if (left > 2) {
    items.push([2, left-1]);
  }

  for (let i = left; i <= right; i++) {
    items.push(i);
  }

  if (right < max - 1) {
    items.push([right+1, max-1]);
  }

  items.push(max);

  return { current, prev, next, items };
}

function updateCards() {
  const div = document.getElementById('puzzle-container');
  if (!div) return;

  const step = itemsPerPage*1 || puzzles.length;
  const first = (page - 1) * step;
  const last = Math.min(first + step, puzzles.length);

  let html = '';
  for (const puzzle of puzzles.slice(first, last)) {
    const [slug, title, dateTime, dateText, order, difficulty] = puzzle;
    html += `
      <a class="puzzle-card" href="/puzzles/${slug}/">
        <img src="${'/assets/images/' + slug + '.svg'}" alt="${title}">
        <h3>${title}</h3>
        <time datetime="${dateTime}">${dateText}</time>
        <span>${'\u2605'.repeat(difficulty).padEnd(5, '\u2606')}</span>
      </a>
    `;
  }
  div.innerHTML = html;

  const p = document.getElementById('shown-puzzles-count');
  if (p) {
    if (last - first === 1)
      p.innerText = `Showing puzzle ${first+1} of ${puzzles.length}`;
    else
      p.innerText = `Showing puzzles ${first+1}-${last} of ${puzzles.length}`;
  }
}

function changePage(p) {
  p = parseInt(p);
  if (isNaN(p)) return;
  if (p < 1) p = 1;
  if (p > maxPage) p = maxPage;

  page = p;
  if (p === 1) {
    urlParams.delete("page");
    return;
  }
  urlParams.set("page", p);
}

function createInput(min, max, text, onEnter) {
  const input = document.createElement('input');
  input.className = 'btn';
  input.type = 'number';
  input.min = min;
  input.max = max;
  input.placeholder = text;
  
  input.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.keyCode === 13)) {
      e.preventDefault();
      if (!e.target.value) {
        e.target.blur(); return;
      }
      onEnter(e);
    }
  });

  input.addEventListener('focus', e => {
    e.target.value = e.target.min;
    e.target.select();
  });

  input.addEventListener('focusout', e => {
    e.target.value = '';
  });

  return input;
}

function populatePaginationBar(bar, pagination) {
  bar.replaceChildren();
  if (maxPage <= 1) return;

  const addButton = (newPage, text = newPage, isActive = false) => {
    const button = document.createElement('button');
    button.className = 'btn';
    button.innerText = text;

    if (isActive)
      button.classList.add('active');
    else if (newPage === null)
      button.disabled = true;
    else {
      button.addEventListener("click", e => {
        changePage(newPage);
        updateURL();
        updateCards();
        updatePagination();
      });
    }

    bar.appendChild(button);
  };

  addButton(pagination.prev, '\u00AB');

  for (const p of pagination.items) {
    if (p === page)
      addButton(p, p, true);
    else if (typeof p === 'object')
      bar.appendChild(createInput(p[0], p[1], '\u2026', e => {
        changePage(e.target.value);
        updateURL();
        updateCards();
        updatePagination();
      }));
    else
      addButton(p);
  }

  addButton(pagination.next, '\u00BB');
}

function updatePagination() {
  const topPag = document.getElementById('paginator-top');
  const bottomPag = document.getElementById('paginator-bottom');
  if (!topPag || !bottomPag) return;

  const pagination = paginate(page, maxPage);
  populatePaginationBar(topPag, pagination);
  populatePaginationBar(bottomPag, pagination);
}

function sortPuzzles(rule, order) {
  RULE: for (let i=0; i<3; i++) {
    switch (rule) {
      case "date":
        puzzles.sort((a, b) => a[4] - b[4]);
        break;
      case "name":
        puzzles.sort((a, b) => a[1].localeCompare(b[1]));
        break;
      default:
        if (i === 0)
          rule = sortRule;
        else
          rule = SORT_RULE_DEFAULT;
        continue RULE;
    }

    if (rule === SORT_RULE_DEFAULT)
      urlParams.delete("sort");
    else
      urlParams.set("sort", rule);
    sortRule = rule;

    break RULE;
  }

  ORDER: for (let i=0; i<3; i++) {
    switch (order) {
      case "asc":
        break;
      case "desc":
        puzzles.reverse();
        break;
      default:
        if (i === 0)
          order = sortOrder;
        else
          order = SORT_ORDER_DEFAULT;
        continue ORDER;
    }

    if (order === SORT_ORDER_DEFAULT)
      urlParams.delete("sort-order");
    else
      urlParams.set("sort-order", order);
    sortOrder = order;

    break ORDER;
  }
}

function changeItemsPerPage(l) {
  if (l === 'max')
    maxPage = 1;
  else {
    l = parseInt(l);
    if (isNaN(l)) return;
    if (l < 1) l = 1;
    maxPage = Math.ceil(puzzles.length / l);
  }
  if (l === ITEMS_PER_PAGE_DEFAULT)
    urlParams.delete("limit");
  else
    urlParams.set("limit", l);
  itemsPerPage = l;
}

function updateLimitBar() {
  const bar = document.getElementById('limit-selector');
  if (!bar) return;

  const generateLimitButton = (v, n = null) => {
    if (n === null) n = v;
    const active = itemsPerPage === v;

    const button = document.createElement('button');
    button.className = 'btn';
    button.innerText = n;
    if (active)
      button.classList.add('active');
    else {
      button.addEventListener("click", (e) => {
        changeItemsPerPage(v);
        changePage(1);
        updateURL();
        updateLimitBar();
        updateCards();
        updatePagination();
      });
    }

    return button;
  };

  const values = [10, 20, 50];
  if (!values.includes(itemsPerPage) && itemsPerPage !== 'max') {
    values.push(itemsPerPage);
    values.sort((a, b) => a - b);
  }

  bar.replaceChildren();

  for (const v of values) {
    bar.appendChild(generateLimitButton(v));
  }
  bar.appendChild(generateLimitButton('max', "Show All"));
  bar.appendChild(createInput(1, puzzles.length, 'Other', e => {
    changeItemsPerPage(e.target.value);
    changePage(1);
    updateURL();
    updateLimitBar();
    updateCards();
    updatePagination();
  }));
}

const urlParams = new URLSearchParams(window.location.search);

let itemsPerPage = ITEMS_PER_PAGE_DEFAULT;
let maxPage;
let page = PAGE_DEFAULT;
let sortRule = SORT_RULE_DEFAULT;
let sortOrder = SORT_ORDER_DEFAULT;

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const response = await fetch("/assets/data/puzzleList.json?t={{ site.time | date: '%s' }}");

    if (!response.ok)
      throw new Error("Network error: " + response.status);

    puzzles.push(...(await response.json()));
  } catch (error) {
    console.error("Loading error: ", error);
    window.location.replace('/puzzles/noscript/');
  }

  maxPage = Math.ceil(puzzles.length / itemsPerPage);
  changeItemsPerPage(urlParams.get("limit"));
  changePage(urlParams.get("page"));
  sortPuzzles(urlParams.get("sort"), urlParams.get("sort-order"));

  updatePagination();
  updateCards();

  {
    const isActive = (p, v) => {
      return (
        (p === "sort" && sortRule === v) ||
        (p === "sort-order" && sortOrder === v)
      );
    }

    const generateSortButton = (p, v, n) => {
      const active = isActive(p, v);

      const button = document.createElement('button');
      button.className = 'btn';
      if (active) button.classList.add('active');
      button.innerText = n;
      button.addEventListener("click", (e) => {
        if (isActive(p, v))
          return;
        changePage(1);
        sortPuzzles(p === "sort" && v, p === "sort-order" && v);
        updateURL();
        updateCards();
        updatePagination();

        button.parentElement.querySelectorAll('.btn').forEach(item => item.classList.remove('active'));
        button.classList.add("active");
      });

      return button;
    };

    const mainDiv = document.createElement("div");
    mainDiv.style.display = "flex";
    mainDiv.style.justifyContent = "space-between";
    mainDiv.style.alignItems = "center";
    mainDiv.style.flexWrap = "wrap";
    {
      const bar = document.getElementById('sort-manager-type');
      bar.appendChild(generateSortButton("sort", "date", "Date"));
      bar.appendChild(generateSortButton("sort", "name", "Name"));
    }
    {
      const bar = document.getElementById('sort-manager-order');
      bar.appendChild(generateSortButton("sort-order", "asc", "Ascending \u2197"));
      bar.appendChild(generateSortButton("sort-order", "desc", "Descending \u2198"));
    }
  }

  updateLimitBar();
});
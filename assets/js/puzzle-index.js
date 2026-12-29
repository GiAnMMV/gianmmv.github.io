---
---
const ITEMS_PER_PAGE_DEFAULT = 10;
const PAGE_DEFAULT = 1;
const SORT_RULE_DEFAULT = 'date';
const SORT_ORDER_DEFAULT = 'desc';
const DIF_FILTER_DEFAULT = '';
const PUZZLES = [];

function updateURL() {
  const uri = urlParams.toString();
  window.history.replaceState({}, '', window.location.pathname + (uri ? "?" + uri : ""));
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
    if (last === first)
      p.innerText = 'No puzzles to show';
    else if (last - first === 1)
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
  if (p === PAGE_DEFAULT) {
    urlParams.delete("page");
    return;
  }
  urlParams.set("page", p);
}

function changeDifFilter(d, action) {
  if (typeof d === 'string') {
    if (action === 'toggle') {
      if (difFilter.includes(d))
        difFilter = difFilter.replaceAll(d, '');
      else
        difFilter += d;
      difFilter = [...difFilter].sort().join('');
    } else {
      difFilter = '';
      for (const i of '12345') {
        if (d.includes(i))
          difFilter += i;
      }
    }
    if (difFilter === DIF_FILTER_DEFAULT)
      urlParams.delete("dif");
    else
      urlParams.set("dif", difFilter);
  }
}

const NumberInput = (() => {
  const enterHandlers = new WeakMap();
  
  const onKeydown = function (e) {
    if ((e.key === 'Enter' || e.keyCode === 13)) {
      e.preventDefault();
      if (this.value) {
        const onEnter = enterHandlers.get(this);
        onEnter(e);
      }
      this.blur();
    }
  };

  const onFocus = function () {
    this.value = this.min;
    this.select();
  };

  const onFocusout = function () {
    this.value = '';
  };

  function create(min, max, text, onEnter) {
    const input = document.createElement('input');
    input.className = 'btn';
    input.type = 'number';
    input.min = min;
    input.max = max;
    input.placeholder = text;
    enterHandlers.set(input, onEnter);
  
    input.addEventListener('keydown', onKeydown);
    input.addEventListener('focus', onFocus);
    input.addEventListener('focusout', onFocusout);

    return input;
  }
  
  return { create };
})();

const pagination = (() => {
  const topPag = document.getElementById('paginator-top');
  const bottomPag = document.getElementById('paginator-bottom');
  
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
  
  function applyPage(page) {
    changePage(page);
    updateURL();
    updateCards();
    update();
  }
  
  const buttonOnClick = function (e) {
    applyPage(e.target.dataset.page);
  };

  const inputOnEnter = function (e) {
    applyPage(e.target.value);
  };

  function createButton(newPage, text = newPage, isActive = false) {
    const button = document.createElement('button');
    button.className = 'btn';
    button.innerText = text;

    if (isActive)
      button.classList.add('active');
    else if (newPage === null)
      button.disabled = true;
    else {
      button.dataset.page = newPage;
      button.addEventListener("click", buttonOnClick);
    }

    return button;
  }

  function populateBar(bar, pagination) {
    bar.replaceChildren();
    if (maxPage <= 1) return;

    bar.appendChild(createButton(pagination.prev, '\u00AB'));

    for (const p of pagination.items) {
      if (p === page)
        bar.appendChild(createButton(p, p, true));
      else if (typeof p === 'object')
        bar.appendChild(NumberInput.create(p[0], p[1], '\u2026', inputOnEnter));
      else
        bar.appendChild(createButton(p));
    }

    bar.appendChild(createButton(pagination.next, '\u00BB'));
  }

  function update() {
    if (!topPag || !bottomPag) return;
    
    maxPage = Math.ceil(puzzles.length / itemsPerPage) || 1;

    const pagination = paginate(page, maxPage);
    populateBar(topPag, pagination);
    populateBar(bottomPag, pagination);
  }
  
  return { update };
})();

function changeSortRule(rule) {
  if (rule !== 'date' && rule !== 'name')
    rule = SORT_RULE_DEFAULT;
  
  if (rule === SORT_RULE_DEFAULT)
    urlParams.delete("sort");
  else
    urlParams.set("sort", rule);
  sortRule = rule;
}

function changeSortOrder(order) {
  if (order !== 'asc' && order !== 'desc')
    order = SORT_ORDER_DEFAULT;
  
  if (order === SORT_ORDER_DEFAULT)
    urlParams.delete("sort-order");
  else
    urlParams.set("sort-order", order);
  sortOrder = order;
}

function sortFilterPuzzles() {
  switch (sortRule) {
    case "date":
      puzzles = PUZZLES.toSorted((a, b) => a[4] - b[4]);
      break;
    case "name":
      puzzles = PUZZLES.toSorted((a, b) => a[1].localeCompare(b[1]));
  }

  if (sortOrder === 'desc')
    puzzles.reverse();

  if (difFilter)
    puzzles = puzzles.filter(p => difFilter.includes(p[5]));
}

function changeItemsPerPage(l) {
  if (l !== 'max') {
    l = parseInt(l);
    if (isNaN(l)) l = ITEMS_PER_PAGE_DEFAULT;
    if (l < 1) l = 1;
  }
  if (l === ITEMS_PER_PAGE_DEFAULT)
    urlParams.delete("limit");
  else
    urlParams.set("limit", l);
  itemsPerPage = l;
}

const limitBar = (() => {
  const bar = document.getElementById('limit-selector');
  
  function applyLimit(limit) {
    changeItemsPerPage(limit);
    changePage(1);
    updateURL();
    update();
    updateCards();
    pagination.update();
  }

  const buttonOnClick = function (e) {
    if (e.target.classList.contains('active')) return;
    applyLimit(e.target.dataset.limit);
  }
  
  const inputOnKeydown = function (e) {
    applyLimit(e.target.value);
  }

  function create() {
    if (!bar) return;
    
    bar.querySelectorAll('button')
      .forEach(button => {
        button.addEventListener("click", buttonOnClick);
      });
    bar.appendChild(NumberInput.create(1, puzzles.length, 'Other', inputOnKeydown));
    
    update();
  }

  function update() {
    if (!bar) return;
    
    bar.querySelectorAll('button')
      .forEach(button => {
        if (button.dataset.limit == itemsPerPage)
          button.classList.add('active');
        else
          button.classList.remove('active');
      });
  }
  
  return { create };
})();

const sortBar = (() => {
  const ruleBar = document.getElementById('sort-manager-rule');
  const orderBar = document.getElementById('sort-manager-order');
  
  function applySort(e, change) {
    if (e.target.classList.contains('active'))
      return;
    const v = e.target.dataset.value;
    changePage(1);
    change(v);
    sortFilterPuzzles();
    updateURL();
    updateCards();
    pagination.update();
    update();
  }
  
  const ruleButtonOnClick = e => {
    applySort(e, changeSortRule);
  };
  
  const orderButtonOnClick = e => {
    applySort(e, changeSortOrder);
  };
  
  function update() {
    for (const button of ruleBar.children) {
      if (button.dataset.value === sortRule)
        button.classList.add('active');
      else
        button.classList.remove('active');
    }
    
    for (const button of orderBar.children) {
      if (button.dataset.value === sortOrder)
        button.classList.add('active');
      else
        button.classList.remove('active');
    }
  }

  function create() {
    for (const button of ruleBar.children) {
      button.addEventListener('click', ruleButtonOnClick);
    }
    for (const button of orderBar.children) {
      button.addEventListener('click', orderButtonOnClick);
    }
    update();
  }
  
  return { create };
})();

const difBar = (() => {
  const bar = document.getElementById('filter-difficulty');
  
  const buttonOnClick = e => {
    changeDifFilter(e.target.dataset.dif, 'toggle');
    
    sortFilterPuzzles();
    changePage(1);
    updateURL();
    update();
    updateCards();
    pagination.update();
  };
  
  function create() {
    for (const button of bar.querySelectorAll('.btn')) {
      button.addEventListener('click', buttonOnClick);
    }
    update();
  }
  
  function update() {
    for (const button of bar.querySelectorAll('.btn')) {
      if (difFilter.includes(button.dataset.dif))
        button.classList.add('active');
      else
        button.classList.remove('active');
    }
  }
  
  return { create };
})();

const urlParams = new URLSearchParams(window.location.search);

let puzzles = [];
let itemsPerPage = ITEMS_PER_PAGE_DEFAULT;
let maxPage;
let page = PAGE_DEFAULT;
let sortRule = SORT_RULE_DEFAULT;
let sortOrder = SORT_ORDER_DEFAULT;
let difFilter = DIF_FILTER_DEFAULT;

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const response = await fetch("/assets/data/puzzleList.json?t={{ site.time | date: '%s' }}");

    if (!response.ok)
      throw new Error("Network error: " + response.status);

    PUZZLES.push(...(await response.json()));
  } catch (error) {
    console.error("Loading error: ", error);
    window.location.replace('/puzzles/noscript/');
  }
  
  changeSortRule(urlParams.get("sort"));
  changeSortOrder(urlParams.get("sort-order"));
  changeDifFilter(urlParams.get("dif"));
  sortFilterPuzzles();
  
  changeItemsPerPage(urlParams.get("limit"));
  maxPage = Math.ceil(puzzles.length / itemsPerPage) || 1;
  changePage(urlParams.get("page"));

  pagination.update();
  updateCards();
  sortBar.create();
  difBar.create();
  limitBar.create();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function loadSource(path, dependencies = {}) {
  const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  });
  assert.deepEqual(compiled.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled.outputText)(name => {
    assert.ok(name in dependencies, 'Unexpected runtime import: ' + name);
    return dependencies[name];
  }, mod, mod.exports);
  return mod.exports;
}

const wallet = loadSource('src/utils/walletExport.ts');
const catalog = loadSource('src/utils/catalogFilms.ts');
const references = loadSource('src/utils/essayFilmRefs.ts');
const film = (doubanId, title, extras = {}) => ({
  doubanId, title, altTitle: '', country: '日本', media: '电影', date: '2025-03-01',
  year: '2025', month: 3, rating: 4, tags: [], posterAccent: '#aaa', code: 'CR-TEST',
  hasComment: false, comment: '', commentLen: 0, hasPoster: false, isComingOfAge: false,
  comingOfAgeType: '', isFormalCut: false, waveId: null, ...extras,
});
const films = [
  film('1', '甲片', { rating: 5, altTitle: '甲の映画' }),
  film('2', '乙片', { country: '中国香港', date: '2025-04-10' }),
  film('3', '丙片', { rating: 3, date: '2024-01-01' }),
];
const filter = { q: '', country: 'all', media: 'all', rating: 'all', year: 'all', month: 'all', special: 'all', onlyComments: false, sort: 'date_desc' };
const essays = [
  { id: 'vol-1', title: '卷一', volume: 'I', blocks: [{ type: 'p', text: '《甲片》《甲片》《乙片》' }] },
  { id: 'vol-2', title: '卷二', volume: 'II', blocks: [{ type: 'p', text: '《丙片》' }] },
  { id: 'vol-3', title: '卷三', volume: 'III', blocks: [{ type: 'p', text: '《甲片》又出现。' }] },
];

test('export preserves ticket order and includes only its four public metadata fields', () => {
  const safe = wallet.buildWalletMarkdown([
    { ...films[1], comment: 'DO NOT EXPORT', date: 'PRIVATE WATCH DATE', rating: 123, extra: 'PRIVATE' },
    films[0],
  ]);
  assert.match(safe, /共 2 部影片/);
  assert.ok(safe.indexOf('1. **乙片**') < safe.indexOf('2. **甲片**'));
  assert.match(safe, /甲の映画 · 日本 · 电影/);
  assert.doesNotMatch(safe, /DO NOT EXPORT|PRIVATE|123|2025-03/);
});

test('export escapes Markdown punctuation and HTML and collapses multiline catalogue text', () => {
  const md = wallet.buildWalletMarkdown([film('test', '[a](b) <img>\n# extra', { altTitle: '   ', country: '', media: '' })]);
  assert.ok(md.includes('\\[a\\]\\(b\\) \\<img\\> \\# extra'));
  assert.equal(md.split('\n').filter(line => /^\d+\. /.test(line)).length, 1);
  assert.doesNotMatch(md, /<img>/);
  assert.match(wallet.buildWalletMarkdown([]), /共 0 部影片/);
});

test('catalogue filtering and neighbours preserve selected ordering, boundary and no-match behavior', () => {
  const original = films.map(f => f.doubanId);
  const order = catalog.filterCatalogFilms(films, { ...filter, country: '日本', sort: 'rating_desc' });
  assert.deepEqual(order.map(f => f.doubanId), ['1', '3']);
  assert.equal(catalog.adjacentFilms(order, '1').next.doubanId, '3');
  assert.equal(catalog.adjacentFilms(order, '1').previous, undefined);
  assert.equal(catalog.adjacentFilms(order, '3').next, undefined);
  assert.equal(catalog.adjacentFilms(order, '2').index, -1);
  assert.deepEqual(catalog.filterCatalogFilms(films, filter).map(f => f.doubanId), ['2', '1', '3']);
  assert.deepEqual(catalog.filterCatalogFilms(films, { ...filter, sort: 'date_asc' }).map(f => f.doubanId), ['3', '1', '2']);
  assert.deepEqual(films.map(f => f.doubanId), original, 'does not mutate catalogue data');
});

test('reverse programme-booklet index uses the forward title resolver and deduplicates mentions', () => {
  assert.deepEqual(references.referencedEssayFilms(essays[0], films).map(f => f.doubanId), ['1', '2']);
  assert.deepEqual(references.essaysReferencingFilm(essays, films, '1').map(e => e.id), ['vol-1', 'vol-3']);
  assert.deepEqual(references.essaysReferencingFilm(essays, films, 'missing'), []);
});

const jsx = (type, props) => ({ type, props });
const jsxRuntime = { jsx, jsxs: jsx };
const react = { useState: initial => [initial, () => {}], useEffect: () => {}, useMemo: fn => fn() };
const icons = new Proxy({}, { get: (_, key) => String(key) });
const shared = {
  react,
  'react/jsx-runtime': jsxRuntime,
  'lucide-react': icons,
  '../hooks/useCinemaData': { assetUrl: x => x },
  '../hooks/useDialogFocus': { useDialogFocus: () => ({ current: null }) },
  './PosterCard': { PosterFallback: 'PosterFallback', renderStars: () => '' },
};
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...nodes(tree.props?.children)];
}
function textOf(tree) {
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  if (Array.isArray(tree)) return tree.map(textOf).join('');
  return tree && typeof tree === 'object' ? textOf(tree.props?.children) : '';
}

test('actual wallet export button downloads the displayed selection, ignores stale IDs, no action when empty', async () => {
  const { WalletDrawer } = loadSource('src/components/WalletDrawer.tsx', { ...shared, '../utils/walletExport': wallet });
  const noop = () => {};
  const props = { open: true, onClose: noop, walletIds: ['2', 'unknown', '1'], films, onSelectFilm: noop, onRemove: noop, onClear: noop };
  const buttonFor = p => nodes(WalletDrawer(p)).find(n => n.type === 'button' && textOf(n).includes('导出片单'));
  assert.equal(buttonFor({ ...props, walletIds: [] }), undefined);
  assert.equal(buttonFor({ ...props, walletIds: ['unknown'] }), undefined);
  assert.equal(buttonFor({ ...props, open: false }), undefined);
  const originalDoc = globalThis.document;
  const originalWindow = globalThis.window;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let blob, clicked = 0, removed = 0, timer, revoked = '';
  const link = { click: () => { clicked++; }, remove: () => { removed++; } };
  try {
    globalThis.document = { createElement: tag => { assert.equal(tag, 'a'); return link; }, body: { appendChild: a => assert.equal(a, link) } };
    globalThis.window = { setTimeout: callback => { timer = callback; } };
    URL.createObjectURL = b => { blob = b; return 'blob:test'; };
    URL.revokeObjectURL = url => { revoked = url; };
    const button = buttonFor(props);
    assert.ok(button);
    assert.equal(button.props.type, 'button');
    button.props.onClick();
    assert.equal(clicked, 1);
    assert.equal(removed, 1);
    assert.equal(link.download, '潮蓝映志-票夹片单.md');
    assert.equal(link.href, 'blob:test');
    assert.equal(blob.type, 'text/markdown;charset=utf-8');
    assert.equal(await blob.text(), wallet.buildWalletMarkdown([films[1], films[0]]));
    assert.equal(revoked, '');
    timer();
    assert.equal(revoked, 'blob:test');
    wallet.downloadWalletMarkdown([]);
    assert.equal(clicked, 1);
  } finally {
    globalThis.document = originalDoc;
    globalThis.window = originalWindow;
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});

test('actual details dialog wires arrows, buttons and reverse-index navigation, but not edit controls', () => {
  const { FilmDetailModal } = loadSource('src/components/FilmDetailModal.tsx', { ...shared, '../utils/catalogFilms': catalog, '../utils/essayFilmRefs': references });
  const oldElement = globalThis.HTMLElement;
  class FakeElement {
    constructor(isEditable = false, input = false) { this.isContentEditable = isEditable; this.input = input; }
    closest() { return this.input ? this : null; }
  }
  globalThis.HTMLElement = FakeElement;
  const visits = [], opened = [];
  const noop = () => {};
  try {
    const dialog = FilmDetailModal({ film: films[0], allFilms: films, waves: [], essays, navigationFilms: [films[0], films[2]],
      navigationLabel: '当前筛选片库', onNavigateFilm: (f, mode) => visits.push([f.doubanId, mode]), onOpenEssay: id => opened.push(id),
      isCollected: false, onToggleWallet: noop, onClose: noop, onSelectFilm: noop, onFilterByTag: noop, initialMode: 'ticket' });
    const flat = nodes(dialog);
    const prev = flat.find(n => n.type === 'button' && textOf(n).includes('上一部'));
    const next = flat.find(n => n.type === 'button' && textOf(n).includes('下一部'));
    assert.equal(prev.props.disabled, true);
    assert.equal(next.props.disabled, false);
    let prevented = 0;
    const event = (key, target) => ({ key, target, nativeEvent: { isComposing: false }, preventDefault: () => prevented++ });
    dialog.props.onKeyDown(event('ArrowLeft', new FakeElement()));
    dialog.props.onKeyDown(event('ArrowRight', new FakeElement(true)));
    dialog.props.onKeyDown(event('ArrowRight', new FakeElement(false, true)));
    dialog.props.onKeyDown({ ...event('ArrowRight', new FakeElement()), nativeEvent: { isComposing: true } });
    dialog.props.onKeyDown({ ...event('ArrowRight', new FakeElement()), ctrlKey: true });
    assert.equal(visits.length, 0);
    dialog.props.onKeyDown(event('ArrowRight', new FakeElement()));
    assert.deepEqual(visits, [['3', 'ticket']]);
    assert.equal(prevented, 1);
    next.props.onClick();
    assert.deepEqual(visits[1], ['3', 'ticket']);
    const reverse = flat.find(n => n.type === 'button' && textOf(n).includes('卷一'));
    reverse.props.onClick();
    assert.deepEqual(opened, ['vol-1']);
  } finally {
    globalThis.HTMLElement = oldElement;
  }
});

test('shared focus management traps Tab, handles Escape and restores the opener', () => {
  const oldElement = globalThis.HTMLElement;
  const oldDoc = globalThis.document;
  let active, handler, cleanup, closeCount = 0;
  class FakeElement {
    constructor() { this.tabIndex = 0; this.isConnected = true; }
    focus() { active = this; }
    matches() { return false; }
    closest() { return null; }
    getClientRects() { return [1]; }
    querySelectorAll() { return [first, last]; }
    contains(el) { return [this, first, last].includes(el); }
  }
  const opener = new FakeElement(), panel = new FakeElement(), first = new FakeElement(), last = new FakeElement();
  active = opener;
  globalThis.HTMLElement = FakeElement;
  globalThis.document = {
    get activeElement() { return active; },
    addEventListener: (name, listener) => { assert.equal(name, 'keydown'); handler = listener; },
    removeEventListener: (name, listener) => { assert.equal(listener, handler); handler = null; },
  };
  try {
    const { useDialogFocus } = loadSource('src/hooks/useDialogFocus.ts', {
      react: { useRef: initial => ({ current: initial === null ? panel : initial }), useEffect: fn => { cleanup = fn(); } },
    });
    useDialogFocus(true, () => closeCount++);
    assert.equal(active, panel);
    const key = (key, shiftKey = false) => ({ key, shiftKey, preventDefault() {}, stopPropagation() {} });
    handler(key('Tab'));
    assert.equal(active, first);
    handler(key('Tab', true));
    assert.equal(active, last);
    handler(key('Tab'));
    assert.equal(active, first);
    handler(key('Escape'));
    assert.equal(closeCount, 1);
    cleanup();
    assert.equal(active, opener);
    assert.equal(handler, null);
  } finally {
    globalThis.HTMLElement = oldElement;
    globalThis.document = oldDoc;
  }
});

test('reduced motion skips the picker delay, and closing a rolling picker cancels the timer', () => {
  const oldWindow = globalThis.window;
  let reduced = true, pending = null, canceled = null, cleanup, picks = 0;
  globalThis.window = {
    matchMedia: () => ({ matches: reduced }),
    setTimeout: fn => { pending = fn; return 17; },
    clearTimeout: id => { canceled = id; pending = null; },
  };
  const mockReact = { ...react, useRef: initial => ({ current: initial }), useEffect: fn => { cleanup = fn(); } };
  try {
    const { RandomPickerModal } = loadSource('src/components/RandomPickerModal.tsx', { ...shared, react: mockReact });
    const tree = RandomPickerModal({ open: true, onClose: () => {}, films: [films[0]], watchlist: [], onPickFilm: () => picks++, onJumpWatchlist: () => {} });
    const draw = nodes(tree).find(n => n.type === 'button' && textOf(n).includes('随机抽出一张票根'));
    draw.props.onClick();
    assert.equal(picks, 1);
    assert.equal(pending, null);
    reduced = false;
    draw.props.onClick();
    assert.equal(picks, 1);
    assert.equal(typeof pending, 'function');
    cleanup();
    assert.equal(canceled, 17);
    assert.equal(pending, null);
  } finally {
    globalThis.window = oldWindow;
  }
});

test('catalog year selector follows new archive years, and filters 2027 records', () => {
  const records = [...films.map(f => f.doubanId === '3' ? { ...f, year: '2024' } : f), film('4', '丁片', { year: '2027', date: '2027-01-01', month: 1 }),
    film('5', '未标注', { year: '', date: '', month: 0 }), film('6', '异常', { year: 'invalid' })];
  assert.deepEqual(catalog.catalogYears(records), ['2027', '2025', '2024']);
  assert.deepEqual(catalog.catalogYears([]), []);
  const { CatalogView } = loadSource('src/views/CatalogView.tsx', {
    ...shared, '../utils/catalogFilms': catalog,
    '../components/PosterCard': { PosterCard: 'PosterCard', PosterFallback: 'PosterFallback', renderStars: () => '' },
  });
  const changes = [], noop = () => {};
  const analytics = { allCountries: ['日本', '中国香港'], allMedia: ['电影'], waves: [], kpis: {} };
  const tree = CatalogView({ films: records, analytics, filter, onChangeFilter: f => changes.push(f),
    onResetFilter: noop, walletIds: [], onSelectFilm: noop });
  const yearSelect = nodes(tree).find(n => n.type === 'select' && textOf(n).includes('全部年份'));
  assert.ok(yearSelect);
  const options = nodes(yearSelect).filter(n => n.type === 'option');
  assert.deepEqual(options.map(o => o.props.value), ['all', '2027', '2025', '2024']);
  yearSelect.props.onChange({ target: { value: '2027' } });
  assert.equal(changes[0].year, '2027');
  assert.deepEqual(catalog.filterCatalogFilms(records, changes[0]).map(f => f.doubanId), ['4']);
});

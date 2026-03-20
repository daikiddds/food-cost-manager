import React, { useEffect, useMemo, useState } from 'react';
import { Archive, CalendarDays, ChefHat, ChevronLeft, ChevronRight, Package, Plus, Trash2 } from 'lucide-react';

type UnitType = 'g' | '個' | '袋';
type CookingAction = 'eat_now' | 'store_only';
type HistoryRecordType = 'cook_and_eat' | 'stored_eat';

type Ingredient = {
  id: number;
  name: string;
  unit: UnitType;
  purchaseQty: number;
  remainingQty: number;
  purchasePrice: number;
};

type DishIngredientUsage = {
  ingredientId: number;
  ingredientName: string;
  unit: UnitType;
  usedQty: number;
  unitCost: number;
  cost: number;
};

type DishHistoryRecord = {
  id: number;
  dishId: number;
  name: string;
  date: string;
  memo: string;
  eatenPortion: number;
  eatenCost: number;
  recordType: HistoryRecordType;
};

type StoredDish = {
  id: number;
  name: string;
  cookDate: string;
  memo: string;
  items: DishIngredientUsage[];
  totalCost: number;
  remainingPortion: number;
  remainingCost: number;
};

type DraftDishItem = {
  ingredientId: number;
  usedQtyText: string;
};

const PORTION_OPTIONS = [1, 0.75, 0.5, 0.33, 0.25] as const;
const UNIT_OPTIONS: UnitType[] = ['g', '個', '袋'];
const STORAGE_KEY = 'food-cost-manager-state-v1';

type TabKey = 'ingredients' | 'cooking' | 'storage' | 'history';

function unitCostOf(ingredient: Ingredient): number {
  return ingredient.purchaseQty > 0 ? ingredient.purchasePrice / ingredient.purchaseQty : 0;
}

function yen(value: number): string {
  return `¥${Math.round(value).toLocaleString('ja-JP')}`;
}

function portionLabel(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

function monthKey(value: string): string {
  return value.slice(0, 7);
}

function createDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getCalendarMatrix(viewMonth: Date): Date[] {
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function calcDishCost(items: DraftDishItem[], ingredientMap: Map<number, Ingredient>): number {
  return items.reduce((sum, row) => {
    const ingredient = ingredientMap.get(row.ingredientId);
    const qty = Number(row.usedQtyText || 0);
    return sum + (ingredient ? unitCostOf(ingredient) * qty : 0);
  }, 0);
}

function todayString() {
  return createDateString(new Date());
}

function createInitialState() {
  const today = todayString();
  return {
    ingredients: [
      { id: 1, name: '鶏むね肉', unit: 'g' as UnitType, purchaseQty: 1000, remainingQty: 700, purchasePrice: 780 },
      { id: 2, name: '玉ねぎ', unit: '個' as UnitType, purchaseQty: 3, remainingQty: 2, purchasePrice: 198 },
      { id: 3, name: '米', unit: 'g' as UnitType, purchaseQty: 2000, remainingQty: 2000, purchasePrice: 1500 },
      { id: 4, name: 'だし', unit: '袋' as UnitType, purchaseQty: 5, remainingQty: 5, purchasePrice: 250 },
    ],
    dishHistory: [
      {
        id: 101,
        dishId: 1,
        name: '鶏肉と玉ねぎ炒め',
        date: today,
        memo: '昼食',
        eatenPortion: 0.5,
        eatenCost: 150,
        recordType: 'cook_and_eat' as HistoryRecordType,
      },
    ],
    storedDishes: [
      {
        id: 1,
        name: '鶏肉と玉ねぎ炒め',
        cookDate: today,
        memo: '昼食',
        items: [
          { ingredientId: 1, ingredientName: '鶏むね肉', unit: 'g' as UnitType, usedQty: 300, unitCost: 0.78, cost: 234 },
          { ingredientId: 2, ingredientName: '玉ねぎ', unit: '個' as UnitType, usedQty: 1, unitCost: 66, cost: 66 },
        ],
        totalCost: 300,
        remainingPortion: 0.5,
        remainingCost: 150,
      },
    ],
  };
}

function runSelfChecks() {
  const sample: Ingredient = { id: 1, name: 'x', unit: 'g', purchaseQty: 100, remainingQty: 100, purchasePrice: 250 };
  console.assert(unitCostOf(sample) === 2.5, 'unitCostOf failed');
  console.assert(monthKey('2026-03-20') === '2026-03', 'monthKey failed');
  console.assert(portionLabel(0.5) === '50%', 'portionLabel failed');
  console.assert(calcDishCost([{ ingredientId: 1, usedQtyText: '10' }], new Map([[1, sample]])) === 25, 'calcDishCost failed');
}

const styles = {
  page: { minHeight: '100vh', background: '#f8fafc', padding: 16, color: '#0f172a', fontFamily: 'Arial, sans-serif' } as React.CSSProperties,
  container: { maxWidth: 1200, margin: '0 auto', display: 'grid', gap: 16 } as React.CSSProperties,
  grid2: { display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' } as React.CSSProperties,
  gridMain: { display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' } as React.CSSProperties,
  card: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 16, boxShadow: '0 1px 2px rgba(0,0,0,0.03)' } as React.CSSProperties,
  titleRow: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 18, marginBottom: 12 } as React.CSSProperties,
  field: { display: 'grid', gap: 6 } as React.CSSProperties,
  input: { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 10, fontSize: 14, boxSizing: 'border-box' } as React.CSSProperties,
  button: { padding: '10px 14px', borderRadius: 10, border: '1px solid #0f172a', background: '#0f172a', color: '#fff', cursor: 'pointer' } as React.CSSProperties,
  buttonSecondary: { padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', cursor: 'pointer' } as React.CSSProperties,
  chipRow: { display: 'flex', flexWrap: 'wrap', gap: 8 } as React.CSSProperties,
  chip: { padding: '8px 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' } as React.CSSProperties,
  chipActive: { padding: '8px 12px', borderRadius: 999, border: '1px solid #0f172a', background: '#0f172a', color: '#fff', cursor: 'pointer' } as React.CSSProperties,
  tabs: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 } as React.CSSProperties,
  tab: { padding: '12px 8px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' } as React.CSSProperties,
  tabActive: { padding: '12px 8px', borderRadius: 12, border: '1px solid #0f172a', background: '#0f172a', color: '#fff', cursor: 'pointer' } as React.CSSProperties,
  itemCard: { border: '1px solid #e2e8f0', borderRadius: 14, padding: 12, background: '#fff' } as React.CSSProperties,
  rowBetween: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 } as React.CSSProperties,
  small: { fontSize: 13, color: '#64748b' } as React.CSSProperties,
  danger: { color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 12, fontSize: 14 } as React.CSSProperties,
  warn: { color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 12, fontSize: 14 } as React.CSSProperties,
  calendarGrid: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 } as React.CSSProperties,
  calendarCell: { minHeight: 88, border: '1px solid #e2e8f0', borderRadius: 12, padding: 8, background: '#fff', cursor: 'pointer', textAlign: 'left' } as React.CSSProperties,
  calendarCellActive: { minHeight: 88, border: '1px solid #0f172a', borderRadius: 12, padding: 8, background: '#0f172a', color: '#fff', cursor: 'pointer', textAlign: 'left' } as React.CSSProperties,
};

function CardBox({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={styles.card}>
      <div style={styles.titleRow}>{icon}{title}</div>
      {children}
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div style={styles.card}>
      <div style={styles.small}>{title}</div>
      <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{value}</div>
    </div>
  );
}

function LabeledInput(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = props;
  return (
    <div style={styles.field}>
      <label>{label}</label>
      <input {...rest} style={styles.input} />
    </div>
  );
}

function LabeledTextarea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div style={styles.field}>
      <label>{label}</label>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} style={{ ...styles.input, minHeight: 80, resize: 'vertical' }} />
    </div>
  );
}

export default function FoodCostManagerApp() {
  const initial = useMemo(() => createInitialState(), []);
  const today = todayString();

  const [activeTab, setActiveTab] = useState<TabKey>('ingredients');
  const [ingredients, setIngredients] = useState<Ingredient[]>(initial.ingredients);
  const [dishHistory, setDishHistory] = useState<DishHistoryRecord[]>(initial.dishHistory);
  const [storedDishes, setStoredDishes] = useState<StoredDish[]>(initial.storedDishes);

  const [ingredientName, setIngredientName] = useState('');
  const [ingredientUnit, setIngredientUnit] = useState<UnitType>('g');
  const [ingredientPurchaseQty, setIngredientPurchaseQty] = useState('');
  const [ingredientPurchasePrice, setIngredientPurchasePrice] = useState('');

  const [dishName, setDishName] = useState('');
  const [dishDate, setDishDate] = useState(today);
  const [dishMemo, setDishMemo] = useState('');
  const [cookingAction, setCookingAction] = useState<CookingAction>('eat_now');
  const [dishEatenPortion, setDishEatenPortion] = useState<number>(1);
  const [draftDishItems, setDraftDishItems] = useState<DraftDishItem[]>([{ ingredientId: 1, usedQtyText: '' }]);

  const [selectedStoredDishId, setSelectedStoredDishId] = useState<number | null>(initial.storedDishes[0]?.id ?? null);
  const [storedDishEatDate, setStoredDishEatDate] = useState(today);
  const [storedDishEatMemo, setStoredDishEatMemo] = useState('');
  const [storedDishEatPortion, setStoredDishEatPortion] = useState<number>(0.5);

  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(today);

  useEffect(() => {
    runSelfChecks();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { ingredients?: Ingredient[]; dishHistory?: DishHistoryRecord[]; storedDishes?: StoredDish[] };
      if (parsed.ingredients) setIngredients(parsed.ingredients);
      if (parsed.dishHistory) setDishHistory(parsed.dishHistory);
      if (parsed.storedDishes) setStoredDishes(parsed.storedDishes);
    } catch {
      // ignore cache parse error
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ingredients, dishHistory, storedDishes }));
  }, [ingredients, dishHistory, storedDishes]);

  const ingredientMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const selectedStoredDish = storedDishes.find((d) => d.id === selectedStoredDishId) ?? null;
  const currentMonth = monthKey(today);
  const monthlyTotal = dishHistory.filter((r) => monthKey(r.date) === currentMonth).reduce((s, r) => s + r.eatenCost, 0);
  const draftDishCost = calcDishCost(draftDishItems, ingredientMap);
  const draftEatenCost = cookingAction === 'store_only' ? 0 : draftDishCost * dishEatenPortion;
  const availableStoredDishPortions = PORTION_OPTIONS.filter((p) => p <= ((selectedStoredDish?.remainingPortion ?? 0) + 0.0001));
  const adjustedStoredDishEatPortion = availableStoredDishPortions.includes(storedDishEatPortion as (typeof PORTION_OPTIONS)[number]) ? storedDishEatPortion : (availableStoredDishPortions[0] ?? 0);
  const storedDishDraftCost = (selectedStoredDish?.totalCost ?? 0) * adjustedStoredDishEatPortion;

  const recordsByDate = useMemo(() => {
    const m = new Map<string, DishHistoryRecord[]>();
    dishHistory.forEach((r) => {
      const list = m.get(r.date) ?? [];
      list.push(r);
      m.set(r.date, list);
    });
    return m;
  }, [dishHistory]);

  const canUseIngredients = draftDishItems.length > 0 && draftDishItems.every((row) => {
    const ingredient = ingredientMap.get(row.ingredientId);
    const usedQty = Number(row.usedQtyText || 0);
    return !!ingredient && usedQty > 0 && ingredient.remainingQty >= usedQty;
  });

  const addIngredient = () => {
    const qty = Number(ingredientPurchaseQty);
    const price = Number(ingredientPurchasePrice);
    if (!ingredientName || !qty || !price) return;
    const newIngredient: Ingredient = { id: Date.now(), name: ingredientName, unit: ingredientUnit, purchaseQty: qty, remainingQty: qty, purchasePrice: price };
    setIngredients((prev) => [newIngredient, ...prev]);
    setIngredientName('');
    setIngredientUnit('g');
    setIngredientPurchaseQty('');
    setIngredientPurchasePrice('');
    setDraftDishItems((prev) => (prev.length === 0 ? [{ ingredientId: newIngredient.id, usedQtyText: '' }] : prev));
  };

  const updateDraftItem = (index: number, patch: Partial<DraftDishItem>) => {
    setDraftDishItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const deleteIngredient = (ingredientId: number) => {
    const nextIngredients = ingredients.filter((ingredient) => ingredient.id !== ingredientId);
    setIngredients(nextIngredients);
    const fallbackIngredientId = nextIngredients[0]?.id;
    setDraftDishItems((prev) => {
      const filtered = prev.filter((row) => row.ingredientId !== ingredientId);
      if (filtered.length > 0) return filtered;
      return fallbackIngredientId ? [{ ingredientId: fallbackIngredientId, usedQtyText: '' }] : [];
    });
  };

  const registerDish = () => {
    if (!dishName || !canUseIngredients) return;
    const detailedItems: DishIngredientUsage[] = draftDishItems.map((row) => {
      const ingredient = ingredientMap.get(row.ingredientId)!;
      const usedQty = Number(row.usedQtyText || 0);
      const unitCost = unitCostOf(ingredient);
      return { ingredientId: ingredient.id, ingredientName: ingredient.name, unit: ingredient.unit, usedQty, unitCost, cost: unitCost * usedQty };
    });

    const totalCost = detailedItems.reduce((s, item) => s + item.cost, 0);
    const eatenPortion = cookingAction === 'store_only' ? 0 : dishEatenPortion;
    const eatenCost = cookingAction === 'store_only' ? 0 : totalCost * eatenPortion;
    const remainingPortion = cookingAction === 'store_only' ? 1 : Math.max(0, 1 - dishEatenPortion);
    const remainingCost = totalCost * remainingPortion;
    const dishId = Date.now();

    setIngredients((prev) => prev.map((ingredient) => {
      const usage = detailedItems.find((item) => item.ingredientId === ingredient.id);
      if (!usage) return ingredient;
      return { ...ingredient, remainingQty: Math.max(0, ingredient.remainingQty - usage.usedQty) };
    }));

    if (cookingAction === 'eat_now') {
      setDishHistory((prev) => [{ id: dishId + 1, dishId, name: dishName, date: dishDate, memo: dishMemo, eatenPortion, eatenCost, recordType: 'cook_and_eat' }, ...prev]);
    }

    if (remainingPortion > 0) {
      setStoredDishes((prev) => [{ id: dishId, name: dishName, cookDate: dishDate, memo: dishMemo, items: detailedItems, totalCost, remainingPortion, remainingCost }, ...prev]);
      setSelectedStoredDishId(dishId);
      setStoredDishEatPortion(PORTION_OPTIONS.find((p) => p <= remainingPortion + 0.0001) ?? 0.5);
    }

    setSelectedCalendarDate(dishDate);
    setCalendarMonth(new Date(`${dishDate}T00:00:00`));
    setDishName('');
    setDishDate(todayString());
    setDishMemo('');
    setCookingAction('eat_now');
    setDishEatenPortion(1);
    setDraftDishItems([{ ingredientId: ingredients[0]?.id ?? 1, usedQtyText: '' }]);
  };

  const deleteStoredDish = (storedDishId: number) => {
    const nextStoredDishes = storedDishes.filter((dish) => dish.id !== storedDishId);
    setStoredDishes(nextStoredDishes);
    if (selectedStoredDishId === storedDishId) {
      const nextSelected = nextStoredDishes[0] ?? null;
      setSelectedStoredDishId(nextSelected?.id ?? null);
      setStoredDishEatPortion(nextSelected ? (PORTION_OPTIONS.find((p) => p <= nextSelected.remainingPortion + 0.0001) ?? 0.5) : 0.5);
    }
  };

  const consumeStoredDish = () => {
    if (!selectedStoredDish) return;
    const portionToEat = adjustedStoredDishEatPortion;
    if (portionToEat <= 0 || portionToEat > selectedStoredDish.remainingPortion) return;

    const eatenCost = selectedStoredDish.totalCost * portionToEat;
    const nextRemainingPortion = Math.max(0, selectedStoredDish.remainingPortion - portionToEat);
    const nextRemainingCost = selectedStoredDish.totalCost * nextRemainingPortion;

    setDishHistory((prev) => [{
      id: Date.now(),
      dishId: selectedStoredDish.id,
      name: selectedStoredDish.name,
      date: storedDishEatDate,
      memo: storedDishEatMemo || '作り置きを食べた',
      eatenPortion: portionToEat,
      eatenCost,
      recordType: 'stored_eat',
    }, ...prev]);

    setStoredDishes((prev) => prev.flatMap((dish) => {
      if (dish.id !== selectedStoredDish.id) return [dish];
      if (nextRemainingPortion <= 0) return [];
      return [{ ...dish, remainingPortion: nextRemainingPortion, remainingCost: nextRemainingCost }];
    }));

    setSelectedCalendarDate(storedDishEatDate);
    setCalendarMonth(new Date(`${storedDishEatDate}T00:00:00`));
    setStoredDishEatDate(todayString());
    setStoredDishEatMemo('');
  };

  const calendarDays = getCalendarMatrix(calendarMonth);
  const selectedDateRecords = recordsByDate.get(selectedCalendarDate) ?? [];

  const renderTabButton = (key: TabKey, label: string) => (
    <button type="button" onClick={() => setActiveTab(key)} style={activeTab === key ? styles.tabActive : styles.tab}>{label}</button>
  );

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.grid2}>
          <StatCard title="今月の実食費" value={yen(monthlyTotal)} />
          <StatCard title="作り置き中" value={String(storedDishes.length)} />
        </div>

        <div style={styles.tabs}>
          {renderTabButton('ingredients', '食材')}
          {renderTabButton('cooking', '料理')}
          {renderTabButton('storage', '作り置き')}
          {renderTabButton('history', '履歴')}
        </div>

        {activeTab === 'ingredients' && (
          <div style={styles.gridMain}>
            <CardBox title="食材を登録" icon={<Package size={18} />}>
              <div style={{ display: 'grid', gap: 12 }}>
                <LabeledInput label="食材名" value={ingredientName} onChange={(e) => setIngredientName(e.target.value)} />
                <div style={styles.field}>
                  <label>単位</label>
                  <div style={styles.chipRow}>
                    {UNIT_OPTIONS.map((unit) => (
                      <button key={unit} type="button" style={ingredientUnit === unit ? styles.chipActive : styles.chip} onClick={() => setIngredientUnit(unit)}>{unit}</button>
                    ))}
                  </div>
                </div>
                <div style={styles.grid2}>
                  <LabeledInput label="購入量" type="number" value={ingredientPurchaseQty} onChange={(e) => setIngredientPurchaseQty(e.target.value)} />
                  <LabeledInput label="購入金額" type="number" value={ingredientPurchasePrice} onChange={(e) => setIngredientPurchasePrice(e.target.value)} />
                </div>
                <button type="button" style={styles.button} onClick={addIngredient}>食材を追加</button>
              </div>
            </CardBox>

            <CardBox title="登録済み食材">
              <div style={{ display: 'grid', gap: 12 }}>
                {ingredients.map((ingredient) => (
                  <div key={ingredient.id} style={styles.itemCard}>
                    <div style={styles.rowBetween}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{ingredient.name}</div>
                        <div style={styles.small}>購入: {ingredient.purchaseQty}{ingredient.unit} / 残り: {ingredient.remainingQty}{ingredient.unit}</div>
                        <div style={styles.small}>購入金額: {yen(ingredient.purchasePrice)}</div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>1{ingredient.unit}あたり {unitCostOf(ingredient).toFixed(3)}円</div>
                      </div>
                      <button type="button" style={styles.buttonSecondary} onClick={() => deleteIngredient(ingredient.id)}><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </CardBox>
          </div>
        )}

        {activeTab === 'cooking' && (
          <div style={styles.gridMain}>
            <CardBox title="料理を登録" icon={<ChefHat size={18} />}>
              <div style={{ display: 'grid', gap: 12 }}>
                <LabeledInput label="料理名" value={dishName} onChange={(e) => setDishName(e.target.value)} />
                <LabeledInput label="作った日" type="date" value={dishDate} onChange={(e) => setDishDate(e.target.value)} />
                <LabeledTextarea label="メモ" value={dishMemo} onChange={setDishMemo} />

                <div style={styles.field}>
                  <label>登録方法</label>
                  <div style={styles.chipRow}>
                    <button type="button" style={cookingAction === 'eat_now' ? styles.chipActive : styles.chip} onClick={() => setCookingAction('eat_now')}>食べる</button>
                    <button type="button" style={cookingAction === 'store_only' ? styles.chipActive : styles.chip} onClick={() => setCookingAction('store_only')}>作り置き用</button>
                  </div>
                </div>

                {cookingAction === 'eat_now' && (
                  <div style={styles.field}>
                    <label>どれぐらい食べたか</label>
                    <div style={styles.chipRow}>
                      {PORTION_OPTIONS.map((p) => (
                        <button key={p} type="button" style={dishEatenPortion === p ? styles.chipActive : styles.chip} onClick={() => setDishEatenPortion(p)}>{portionLabel(p)}</button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ ...styles.itemCard, display: 'grid', gap: 12 }}>
                  <div style={styles.rowBetween}>
                    <div style={{ fontWeight: 700 }}>使用した食材</div>
                    <button
                      type="button"
                      style={ingredients.length === 0 ? { ...styles.buttonSecondary, opacity: 0.5, cursor: 'not-allowed' } : styles.buttonSecondary}
                      onClick={() => {
                        if (ingredients[0]) setDraftDishItems((prev) => [...prev, { ingredientId: ingredients[0].id, usedQtyText: '' }]);
                      }}
                      disabled={ingredients.length === 0}
                    >
                      <Plus size={16} />
                    </button>
                  </div>

                  {ingredients.length === 0 && <div style={styles.warn}>登録済食材がありません。先に食材を追加してください。</div>}

                  {ingredients.length > 0 && draftDishItems.map((row, index) => {
                    const ingredient = ingredientMap.get(row.ingredientId);
                    return (
                      <div key={`${row.ingredientId}-${index}`} style={{ ...styles.itemCard, display: 'grid', gap: 10 }}>
                        <div style={styles.field}>
                          <label>食材</label>
                          <select style={styles.input} value={row.ingredientId} onChange={(e) => updateDraftItem(index, { ingredientId: Number(e.target.value) })}>
                            {ingredients.map((item) => (
                              <option key={item.id} value={item.id}>{item.name}（残り {item.remainingQty}{item.unit}）</option>
                            ))}
                          </select>
                        </div>
                        <LabeledInput label={`使用量${ingredient ? `（${ingredient.unit}）` : ''}`} type="number" value={row.usedQtyText} onChange={(e) => updateDraftItem(index, { usedQtyText: e.target.value })} />
                        <button type="button" style={styles.buttonSecondary} onClick={() => setDraftDishItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev))}>この行を削除</button>
                      </div>
                    );
                  })}
                </div>

                {!canUseIngredients && draftDishItems.length > 0 && <div style={styles.danger}>使用量が残量を超えている食材があります。</div>}

                <div style={styles.grid2}>
                  <StatCard title="料理の総額" value={yen(draftDishCost)} />
                  <StatCard title="今回食べた分" value={yen(draftEatenCost)} />
                </div>

                <button type="button" style={!canUseIngredients ? { ...styles.button, opacity: 0.5, cursor: 'not-allowed' } : styles.button} onClick={registerDish} disabled={!canUseIngredients}>料理を登録</button>
              </div>
            </CardBox>

            <CardBox title="仕様メモ">
              <div style={{ display: 'grid', gap: 8, fontSize: 14, color: '#475569' }}>
                <div>・食材在庫は料理登録時点で減ります。</div>
                <div>・「作り置き用」は食費計上せず、100%作り置きへ移します。</div>
                <div>・履歴種別は内部で分離しているので、将来の集計拡張に対応しやすい構造です。</div>
              </div>
            </CardBox>
          </div>
        )}

        {activeTab === 'storage' && (
          <div style={styles.gridMain}>
            <CardBox title="作り置き一覧" icon={<Archive size={18} />}>
              <div style={{ display: 'grid', gap: 12 }}>
                {storedDishes.length === 0 && <div style={styles.small}>作り置きはありません。</div>}
                {storedDishes.map((dish) => (
                  <div key={dish.id} style={styles.itemCard}>
                    <div style={styles.rowBetween}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStoredDishId(dish.id);
                          setStoredDishEatPortion(PORTION_OPTIONS.find((p) => p <= dish.remainingPortion + 0.0001) ?? dish.remainingPortion);
                        }}
                        style={{ flex: 1, textAlign: 'left', border: 'none', background: selectedStoredDishId === dish.id ? '#e2e8f0' : '#fff', borderRadius: 10, padding: 10, cursor: 'pointer' }}
                      >
                        <div style={{ fontWeight: 700 }}>{dish.name}</div>
                        <div style={styles.small}>作成日: {formatDate(dish.cookDate)}</div>
                        <div style={styles.small}>{dish.memo || 'メモなし'}</div>
                        <div style={{ marginTop: 6, fontSize: 14 }}>残り {portionLabel(dish.remainingPortion)} / {yen(dish.remainingCost)}</div>
                      </button>
                      <button type="button" style={styles.buttonSecondary} onClick={() => deleteStoredDish(dish.id)} aria-label={`${dish.name} を削除`}><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </CardBox>

            <CardBox title="作り置きを食べる">
              {!selectedStoredDish && <div style={styles.small}>上の一覧から作り置きを選択してください。</div>}
              {selectedStoredDish && (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ ...styles.itemCard, background: '#f8fafc' }}>
                    <div style={{ fontWeight: 700 }}>{selectedStoredDish.name}</div>
                    <div style={styles.small}>作成日: {formatDate(selectedStoredDish.cookDate)}</div>
                    <div style={styles.small}>残り割合: {portionLabel(selectedStoredDish.remainingPortion)}</div>
                    <div style={styles.small}>残り食費: {yen(selectedStoredDish.remainingCost)}</div>
                  </div>
                  <LabeledInput label="食べた日" type="date" value={storedDishEatDate} onChange={(e) => setStoredDishEatDate(e.target.value)} />
                  <LabeledTextarea label="メモ" value={storedDishEatMemo} onChange={setStoredDishEatMemo} />
                  <div style={styles.field}>
                    <label>食べた量</label>
                    <div style={styles.chipRow}>
                      {availableStoredDishPortions.map((p) => (
                        <button key={p} type="button" style={adjustedStoredDishEatPortion === p ? styles.chipActive : styles.chip} onClick={() => setStoredDishEatPortion(p)}>{portionLabel(p)}</button>
                      ))}
                    </div>
                  </div>
                  <StatCard title="今回食べた分" value={yen(storedDishDraftCost)} />
                  <button type="button" style={styles.button} onClick={consumeStoredDish}>作り置きを食べる</button>
                </div>
              )}
            </CardBox>
          </div>
        )}

        {activeTab === 'history' && (
          <div style={styles.gridMain}>
            <CardBox title="カレンダー" icon={<CalendarDays size={18} />}>
              <div style={styles.rowBetween}>
                <button type="button" style={styles.buttonSecondary} onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
                <div style={{ fontWeight: 700 }}>{calendarMonth.getFullYear()}年{calendarMonth.getMonth() + 1}月</div>
                <button type="button" style={styles.buttonSecondary} onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
              </div>

              <div style={{ ...styles.calendarGrid, marginTop: 12, fontSize: 13, color: '#64748b', textAlign: 'center' }}>
                {['日', '月', '火', '水', '木', '金', '土'].map((d) => <div key={d}>{d}</div>)}
              </div>

              <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                {Array.from({ length: 6 }, (_, w) => (
                  <div key={w} style={styles.calendarGrid}>
                    {calendarDays.slice(w * 7, w * 7 + 7).map((dateObj) => {
                      const dateStr = createDateString(dateObj);
                      const records = recordsByDate.get(dateStr) ?? [];
                      const isCurrentMonth = dateObj.getMonth() === calendarMonth.getMonth();
                      const isSelected = dateStr === selectedCalendarDate;
                      return (
                        <button key={dateStr} type="button" onClick={() => setSelectedCalendarDate(dateStr)} style={isSelected ? styles.calendarCellActive : { ...styles.calendarCell, opacity: isCurrentMonth ? 1 : 0.45 }}>
                          <div style={{ marginBottom: 6, fontWeight: 700 }}>{dateObj.getDate()}</div>
                          {records.slice(0, 1).map((r) => (
                            <div key={r.id} style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', background: isSelected ? 'rgba(255,255,255,0.12)' : '#f1f5f9', borderRadius: 8, padding: '4px 6px' }}>{r.name}</div>
                          ))}
                          {records.length > 1 && <div style={{ fontSize: 12, marginTop: 4 }}>+{records.length - 1}件</div>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </CardBox>

            <CardBox title={`${formatDate(selectedCalendarDate)} の記録`}>
              <div style={{ display: 'grid', gap: 12 }}>
                {selectedDateRecords.length === 0 && <div style={styles.small}>この日の記録はありません。</div>}
                {selectedDateRecords.map((record) => (
                  <div key={record.id} style={styles.itemCard}>
                    <div style={styles.rowBetween}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{record.name}</div>
                        <div style={styles.small}>{record.memo || 'メモなし'}</div>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: 14 }}>
                        <div>{yen(record.eatenCost)}</div>
                        <div style={styles.small}>{portionLabel(record.eatenPortion)}</div>
                      </div>
                    </div>
                    <div style={{ marginTop: 8, fontSize: 14, color: '#475569' }}>{record.recordType === 'cook_and_eat' ? '作った日に食べた' : '作り置きを食べた'}</div>
                  </div>
                ))}
              </div>
            </CardBox>
          </div>
        )}
      </div>
    </div>
  );
}

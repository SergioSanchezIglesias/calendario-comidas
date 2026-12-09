import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TODAY } from '../../calendar/application/today';
import { isLocalDate, toYearMonth, yearMonthOf } from '../../calendar/domain/local-date';
import { Unit } from '../../dishes/domain/dish';
import { QUANTITY_MESSAGES, UNIT_LABELS } from '../../dishes/ui/dish-texts';
import { Printer } from '../../shared/ui/printer';
import { ShoppingList } from '../application/shopping-list';
import { formatSources } from '../domain/aggregate';
import {
  DateRange,
  isOrdered,
  nextWeek,
  parseRange,
  rangeTitle,
  thisMonth,
  thisWeek,
} from '../domain/date-range';
import { ShoppingTextEntry, shoppingListText } from '../domain/shopping-text';
import {
  COPIED_MESSAGE,
  COPY_FAILED_MESSAGE,
  RANGE_ORDER_MESSAGE,
  formatAmount,
} from './shopping-texts';

/** URL parameters holding the range, as local `YYYY-MM-DD` dates. */
const FROM_PARAM = 'desde';
const TO_PARAM = 'hasta';

/** The quick ranges, in the order of their buttons. */
const PRESETS: readonly { readonly label: string; readonly range: (today: string) => DateRange }[] =
  [
    { label: 'Esta semana', range: thisWeek },
    { label: 'Semana que viene', range: nextWeek },
    { label: 'Este mes', range: thisMonth },
  ];

/**
 * The shopping list of a date range. The range lives in the URL; the lines, the marks and the
 * edited quantities live in `ShoppingList`, so they survive leaving this page.
 */
@Component({
  selector: 'app-shopping-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shopping-page.html',
  styleUrl: './shopping-page.scss',
})
export class ShoppingPage {
  protected readonly list = inject(ShoppingList);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly today = inject(TODAY);
  private readonly printer = inject(Printer);

  protected readonly presets = PRESETS;
  protected readonly unitLabels = UNIT_LABELS;
  protected readonly quantityMessages = QUANTITY_MESSAGES;
  protected readonly rangeOrderMessage = RANGE_ORDER_MESSAGE;
  protected readonly copiedMessage = COPIED_MESSAGE;
  protected readonly copyFailedMessage = COPY_FAILED_MESSAGE;
  protected readonly formatAmount = formatAmount;
  protected readonly formatSources = formatSources;

  /** The range of the URL. */
  protected readonly range = signal<DateRange>(thisWeek(this.today()));
  /** False when "Desde" is after "Hasta": there is no list to show. */
  protected readonly ordered = computed(() => isOrdered(this.range()));
  protected readonly title = computed(() => rangeTitle(this.range()));
  /** Month the empty state links to: the one of "Desde", as `YYYY-MM`. */
  protected readonly calendarMonth = computed(() => toYearMonth(yearMonthOf(this.range().from)));

  /** What goes to the shop: the checked lines with the amount to buy. Copied and printed alike. */
  protected readonly buyEntries = computed<ShoppingTextEntry[]>(() =>
    this.list
      .items()
      .filter((item) => item.checked && item.buy)
      .map((item) => ({ name: item.name, amount: formatAmount(item.buy!) })),
  );
  /** The text "Copiar lista" copies. */
  protected readonly copyText = computed(() => shoppingListText(this.title(), this.buyEntries()));
  /** Outcome of the last "Copiar lista", until the list changes. */
  protected readonly copyOutcome = signal<'none' | 'copied' | 'failed'>('none');

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((params) => {
      const range = parseRange(params.get(FROM_PARAM), params.get(TO_PARAM), this.today());
      this.range.set(range);
      this.copyOutcome.set('none');
      if (isOrdered(range)) void this.list.show(range);
    });
  }

  protected usePreset(range: (today: string) => DateRange): void {
    this.writeRangeToUrl(range(this.today()));
  }

  protected onFrom(event: Event): void {
    this.onDate(event, (from) => ({ from, to: this.range().to }));
  }

  protected onTo(event: Event): void {
    this.onDate(event, (to) => ({ from: this.range().from, to }));
  }

  protected onChecked(ingredientId: string, event: Event): void {
    this.list.setChecked(ingredientId, (event.target as HTMLInputElement).checked);
    this.copyOutcome.set('none');
  }

  protected checkAll(checked: boolean): void {
    this.list.setAllChecked(checked);
    this.copyOutcome.set('none');
  }

  protected onQuantity(ingredientId: string, event: Event): void {
    this.list.setQuantity(ingredientId, (event.target as HTMLInputElement).value);
    this.copyOutcome.set('none');
  }

  protected onUnit(ingredientId: string, event: Event): void {
    this.list.setUnit(ingredientId, (event.target as HTMLSelectElement).value as Unit);
    this.copyOutcome.set('none');
  }

  protected reset(ingredientId: string): void {
    this.list.reset(ingredientId);
    this.copyOutcome.set('none');
  }

  /** Copies the list; when the clipboard is not available, the page shows the text instead. */
  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.copyText());
      this.copyOutcome.set('copied');
    } catch {
      this.copyOutcome.set('failed');
    }
  }

  /** Prints the list; the print styles leave only the title and the lines to buy. */
  protected print(): void {
    this.printer.print();
  }

  /** A cleared or incomplete date input has no date: the range stays as it is. */
  private onDate(event: Event, withDate: (date: string) => DateRange): void {
    const date = (event.target as HTMLInputElement).value;
    if (isLocalDate(date)) this.writeRangeToUrl(withDate(date));
  }

  private writeRangeToUrl({ from, to }: DateRange): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [FROM_PARAM]: from, [TO_PARAM]: to },
    });
  }
}

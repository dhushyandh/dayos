import { useState, useMemo } from "react";
import { View, Pressable } from "react-native";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Check,
  Wallet,
} from "lucide-react-native";
import { monthlyActivity } from "../../core/spending";
import { local, saveLocal } from "../../core/local";
import { money } from "../../core/ledger";
import { localDay, useSession } from "../../core/session";
import { useClock } from "../../shared/useClock";
import { Card, row, Label, center } from "../../shared/Mobile";
import { DayGrid, Segments } from "../../shared/DayGrid";
import { useStyle, useColors } from "../../shared/ui";
import { Deck, Insight, Trend, Silk, tones, Ring } from "../../shared/Visuals";
import { appearance, customize } from "../../core/appearance";

export function SpendingCalendar({ month }: { month: string }) {
  const session = useSession(),
    { first_day, balances } = useStyle(),
    c = useColors(),
    today = localDay(new Date(useClock()));
  const data = useMemo(
    () => monthlyActivity(session.c.sql, month, today, first_day),
    [session, month, today, first_day],
  );
  const [flat, set] = useState(false),
    [chosen, choose] = useState<number | null>(null);
  const { cells, elapsed, hasData, free, streak, net, change } = data;
  const selected = chosen ?? Math.max(0, elapsed - 1),
    cell = cells[selected]!;
  const fmt = (n: bigint) => money(session.p.currency, n).replace(/\.00$/, "");
  const hidden = balances === "Hidden";
  const values = cells.slice(0, elapsed).map((v) => v.intensity);
  return (
    <>
      <Card>
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <Label font="Serif" size={21}>
            Spending calendar
          </Label>
          {!hidden && (
            <Segments
              choices={["3D", "2D"]}
              index={Number(flat)}
              select={(i) => set(i === 1)}
            />
          )}
        </View>
        {hidden ? (
          <Label>Show balances to view daily spending.</Label>
        ) : (
          <>
            <Label color={c.sub}>{month} · Purchases before refunds</Label>
            <DayGrid
              cells={cells}
              flat={flat}
              selected={selected}
              choose={choose}
              today={today}
            />
            <View
              style={{
                ...row,
                justifyContent: "center",
                flexWrap: "wrap",
                gap: 6,
              }}
            >
              <Label color={c.sub}>None</Label>
              {[c.muted, "#EBC7A2", "#DC9269", "#C26440", "#9F422B"].map(
                (t) => (
                  <View
                    key={t}
                    style={{
                      backgroundColor: t,
                      width: 14,
                      height: 10,
                      borderRadius: 3,
                    }}
                  />
                ),
              )}
              <Label color={c.sub}>Most</Label>
            </View>
            <View
              style={{
                ...row,
                backgroundColor: c.muted,
                borderRadius: 17,
                paddingVertical: 8,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous day"
                disabled={!selected}
                onPress={() => choose(selected - 1)}
                style={{ ...center, width: 44, height: 48 }}
              >
                <ChevronLeft size={20} color={selected ? c.ink : c.line} />
              </Pressable>
              <View
                accessible
                accessibilityLiveRegion="polite"
                style={{ ...center, flex: 1, gap: 3 }}
              >
                <Label color={c.sub}>
                  {cell.day}
                  {cell.day > today ? " · Future" : ""}
                </Label>
                <Label size={18} font="Bold" style={{ textAlign: "center" }}>
                  {cell.gross ? fmt(cell.gross) : "No purchases"}
                </Label>
                {cell.refund > 0n && <Label>Refunds {fmt(cell.refund)}</Label>}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next day"
                disabled={!cells[selected + 1]}
                onPress={() => choose(selected + 1)}
                style={{ ...center, width: 44, height: 48 }}
              >
                <ChevronRight
                  size={20}
                  color={cells[selected + 1] ? c.ink : c.line}
                />
              </Pressable>
            </View>
            {!hasData && (
              <Label color={c.sub}>
                No purchases or refunds recorded through today.
              </Label>
            )}
          </>
        )}
      </Card>
      {!hidden && hasData && (
        <Deck
          label="spending insight"
          pages={[
            <Insight
              key="net"
              tone={0}
              title="Net spending"
              metric={fmt(net)}
              detail={
                change === null
                  ? "No positive prior spending to compare"
                  : (change > 0n ? "+" : "") +
                    change +
                    "% vs " +
                    (today.startsWith(month)
                      ? "last month to date"
                      : "previous month")
              }
            >
              <Trend
                area
                values={values}
                color="#ffd09d"
                label="Daily purchases before refunds"
              />
            </Insight>,
            <Insight
              key="free"
              tone={1}
              title="Days without recorded purchases"
              metric={free + " of " + elapsed}
              detail={streak + " consecutive days at period end"}
            >
              <Ring
                size={84}
                slices={[
                  {
                    start: 0,
                    length: (100 * free) / elapsed,
                    color: "#d6e8b7",
                  },
                ]}
              >
                <Label font="Bold" color="#fff">
                  {Math.round((100 * free) / elapsed)}%
                </Label>
              </Ring>
            </Insight>,
          ]}
        />
      )}
    </>
  );
}

export function WalletDeck({
  apply,
  open,
}: {
  apply: (fn: () => void) => void;
  open: (id: string) => void;
}) {
  const {
      c: { sql },
      wallets,
      p,
    } = useSession(),
    hidden = useStyle().balances === "Hidden",
    prefs = local(sql);
  const active = wallets.filter((a) => !a.archived);
  const Icon = hidden ? EyeOff : Eye;
  if (!active.length) return null;
  return (
    <Deck
      label="account"
      pages={active.map((a, i) => {
        const tone = prefs.walletColors?.[a.id] ?? i % tones.length;
        return (
          <Silk key={a.id} tone={tone}>
            <View style={{ ...row, gap: 8 }}>
              <Wallet color="#FFE0AD" size={22} />
              <Label color="#fff1dc" font="Bold" style={{ flex: 1 }}>
                {a.kind}
              </Label>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hidden ? "Show balances" : "Hide balances"}
                onPress={() =>
                  apply(() =>
                    customize(sql, {
                      ...appearance(sql),
                      balances: hidden ? "Visible" : "Hidden",
                    }),
                  )
                }
                style={{ ...center, width: 44, height: 44 }}
              >
                <Icon size={20} color="#fff" />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => open(a.id)}
              style={{ gap: 5 }}
            >
              <Label color="#fff" size={17}>
                {a.name}
              </Label>
              <Label color="#fff" font="Serif" size={32} lines={1}>
                {hidden ? "••••" : money(p.currency, a.balance)}
              </Label>
              <Label color="#ffe8cd">Account history →</Label>
            </Pressable>
            <View style={{ ...row, flexWrap: "wrap" }}>
              {tones.map((t, j) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityLabel={
                    ["Espresso", "Forest", "Plum", "Ocean", "Clay"][j] + " card"
                  }
                  accessibilityState={{ selected: tone === j }}
                  style={{ ...center, width: 44, height: 44 }}
                  onPress={() =>
                    apply(() => {
                      const settings = local(sql);
                      saveLocal(sql, {
                        ...settings,
                        walletColors: { ...settings.walletColors, [a.id]: j },
                      });
                    })
                  }
                >
                  <View
                    style={{
                      ...center,
                      width: 26,
                      height: 26,
                      borderRadius: 14,
                      backgroundColor: t,
                      borderWidth: 1,
                      borderColor: "#fff9",
                    }}
                  >
                    {tone === j && <Check size={16} color="white" />}
                  </View>
                </Pressable>
              ))}
            </View>
          </Silk>
        );
      })}
    />
  );
}

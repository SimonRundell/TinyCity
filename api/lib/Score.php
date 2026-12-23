<?php
/**
 * Score.php — the leaderboard's composite score formula, computed
 * server-side from a decoded save (Game.serialize() shape) rather than
 * trusted from the client, so the number is authoritative.
 */

class Score
{
    /**
     * @param array $save decoded save JSON
     * @return array{score:int, population:int, cash:int, tier:int, avgHappiness:int}
     */
    public static function compute(array $save): array
    {
        $cash = (int) round($save['cash'] ?? 0);
        $tier = (int) ($save['tier'] ?? 1);

        // Game.serialize() stores tenants as Array.from(Map.entries()), i.e.
        // [[id, tenantObject], ...] once round-tripped through JSON.
        $tenants = is_array($save['tenants'] ?? null) ? $save['tenants'] : [];
        $population = count($tenants);

        $happinessSum = 0;
        $happinessCount = 0;
        foreach ($tenants as $entry) {
            $tenant = $entry[1] ?? null;
            if (is_array($tenant) && isset($tenant['happiness'])) {
                $happinessSum += (float) $tenant['happiness'];
                $happinessCount++;
            }
        }
        $avgHappiness = $happinessCount > 0 ? (int) round($happinessSum / $happinessCount) : 0;

        $score = (int) max(0, round($population * 10 + $cash * 0.1 + $tier * 500 + $avgHappiness * 20));

        return [
            'score' => $score,
            'population' => $population,
            'cash' => $cash,
            'tier' => $tier,
            'avgHappiness' => $avgHappiness,
        ];
    }
}

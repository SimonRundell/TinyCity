<?php
/**
 * SaveRepair.php — server-side mirror of Game.js's
 * repairDuplicateTenantHomes()/repairDuplicateTenantJobs(). A tenant should
 * only ever be listed in their actual home's tenantIds and actual
 * workplace's jobTenantIds; a historical client-side bug could leave a
 * tenant referenced in more than one building, double-counting them (e.g.
 * two different tenants both showing in the same building's list, or one
 * tenant's name appearing to live in two homes at once).
 *
 * The client repairs this on load, but the cloud save is now the only save
 * there is — a stale/corrupted browser session can push the same
 * corruption right back up on its next autosave. Repairing here too, on
 * both load and save, means it can't silently recur.
 */

class SaveRepair
{
    /**
     * @param array $save decoded save JSON (Game.serialize() shape)
     * @return array{save:array, changed:bool, removed:array[]} the repaired
     * save, whether anything was actually fixed, and — for logging — one
     * entry per stale reference stripped: {buildingId, tenantId, list}
     * where list is 'tenantIds' or 'jobTenantIds'.
     */
    public static function repair(array $save): array
    {
        if (!isset($save['tenants']) || !isset($save['world']['buildings'])) {
            return ['save' => $save, 'changed' => false, 'removed' => []];
        }

        $tenantsById = [];
        foreach ($save['tenants'] as $entry) {
            [$tid, $tenant] = $entry;
            $tenantsById[$tid] = $tenant;
        }

        $changed = false;
        $removed = [];
        foreach ($save['world']['buildings'] as &$entry) {
            $buildingId = $entry[0];
            $b = &$entry[1];

            if (!empty($b['tenantIds'])) {
                $before = $b['tenantIds'];
                $b['tenantIds'] = array_values(array_filter($before, function ($tid) use ($tenantsById, $buildingId) {
                    return isset($tenantsById[$tid]) && $tenantsById[$tid]['homeId'] === $buildingId;
                }));
                if ($b['tenantIds'] !== $before) {
                    $changed = true;
                    foreach (array_diff($before, $b['tenantIds']) as $tid) {
                        $removed[] = ['buildingId' => $buildingId, 'tenantId' => $tid, 'list' => 'tenantIds'];
                    }
                }
            }

            if (!empty($b['jobTenantIds'])) {
                $before = $b['jobTenantIds'];
                $b['jobTenantIds'] = array_values(array_filter($before, function ($tid) use ($tenantsById, $buildingId) {
                    return isset($tenantsById[$tid]) && $tenantsById[$tid]['jobId'] === $buildingId;
                }));
                if ($b['jobTenantIds'] !== $before) {
                    $changed = true;
                    foreach (array_diff($before, $b['jobTenantIds']) as $tid) {
                        $removed[] = ['buildingId' => $buildingId, 'tenantId' => $tid, 'list' => 'jobTenantIds'];
                    }
                }
            }
        }
        unset($entry, $b);

        return ['save' => $save, 'changed' => $changed, 'removed' => $removed];
    }
}

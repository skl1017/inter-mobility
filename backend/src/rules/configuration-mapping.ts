// Pure functions: a configuration from its database columns to the API format,
// and back. The API format is also what an execution copies.
import type { Configuration } from './configuration.entity.js';
import type {
  ConfigurationDto,
  CriterionDto,
} from './dto/configuration.dto.js';
import type { ScoringCriterion } from './scoring.js';

// Threshold as one object, tie-break order as a list of attribute keys.
export function toConfigurationDto({
  name,
  algorithm,
  criteria,
}: Configuration): ConfigurationDto {
  const byId = [...criteria].sort((a, b) => a.id - b.id);
  const byRank = [...criteria].sort((a, b) => a.tieBreakRank - b.tieBreakRank);
  return {
    name,
    algorithm,
    criteria: byId.map((criterion): CriterionDto => {
      const view: CriterionDto = {
        attribute: criterion.attributeKey,
        weight: criterion.weight,
        divisor: criterion.divisor,
      };
      if (criterion.thresholdType !== null) {
        view.threshold = {
          type: criterion.thresholdType,
          value: criterion.thresholdValue!,
        };
      }
      return view;
    }),
    tieBreakOrder: byRank.map((criterion) => criterion.attributeKey),
  };
}

export function toScoringCriteria({
  criteria,
  tieBreakOrder,
}: Pick<ConfigurationDto, 'criteria' | 'tieBreakOrder'>): ScoringCriterion[] {
  return criteria.map((criterion) => ({
    attributeKey: criterion.attribute,
    weight: criterion.weight,
    divisor: criterion.divisor,
    thresholdType: criterion.threshold?.type ?? null,
    thresholdValue: criterion.threshold?.value ?? null,
    tieBreakRank: tieBreakOrder.indexOf(criterion.attribute) + 1,
  }));
}

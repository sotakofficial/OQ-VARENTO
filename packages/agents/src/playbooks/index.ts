export * from "../owner-disclosure-policy";
export * from "../operational-ceilings";
export * from "../executive-dispatch";
export * from "../tone-persona-pack";
export * from "../deputy-dispatchers";
export * from "../local-role-adapters";
export * from "../role-extensions";
export * from "./types";
export * from "./enterprise-strategy";
export * from "./workforce-enablement";
export * from "./commerce-operations";
export * from "./original-content-growth";
export * from "./monetization-acceleration";
export * from "./verification-and-holds";
export * from "./venture-and-marketing-studio";
export * from "./agent-template-factory";
export * from "./intensive-curricula";
import type { PlaybookPack } from "./types";
import { enterpriseStrategyPack } from "./enterprise-strategy";
import { workforceEnablementPack } from "./workforce-enablement";
import { commerceOperationsPack } from "./commerce-operations";
import { originalContentGrowthPack } from "./original-content-growth";
import { monetizationAccelerationPack } from "./monetization-acceleration";
import { ventureAndMarketingStudioPack } from "./venture-and-marketing-studio";
import { agentTemplateFactoryPack } from "./agent-template-factory";
import { intensiveCurriculaPack } from "./intensive-curricula";
import { resilienceAndLocalStudioPack } from "./resilience-and-local-studio";
export const PLAYBOOK_PACKS:readonly PlaybookPack[]=Object.freeze([enterpriseStrategyPack,workforceEnablementPack,commerceOperationsPack,originalContentGrowthPack,monetizationAccelerationPack,ventureAndMarketingStudioPack,agentTemplateFactoryPack,intensiveCurriculaPack,resilienceAndLocalStudioPack]);
export function validatePlaybookRegistry():readonly string[] {
 const errors:string[]=[];const ids=new Set<string>();
 for(const pack of PLAYBOOK_PACKS){if(ids.has(pack.id))errors.push("DUPLICATE_PLAYBOOK_ID:"+pack.id);ids.add(pack.id);if(pack.version!=="1.0.0")errors.push("UNSUPPORTED_PLAYBOOK_VERSION:"+pack.id);if(pack.defaultMode!=="sandbox"||pack.externalExecution!==false)errors.push("UNSAFE_EXECUTION_DEFAULT:"+pack.id);if(!pack.checks.some(check=>check.required))errors.push("MISSING_REQUIRED_CHECK:"+pack.id);}
 return Object.freeze(errors);
}

export * from "../employee-display-names";
export * from "../reference-stack-registry";
export * from "../training-queue";
export * from "../developments-radar";
export * from "../ceo-resilience";

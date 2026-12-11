// Turns the results of `@casoon/structured-data-wasm` (the web-checks rules, the single source of
// truth for Google's rich-result requirements) into messages. Used by the build log and the Dev
// Toolbar; the rules themselves live in web-checks, not here.
import type { NodeAssessment, SchemaRuleAssessment, TypedVocabIssue } from '@casoon/structured-data-wasm';

/** What web-checks found for one node, as messages. */
export interface NodeFindings {
  /** `type`, `feature` and path of every missing required property. */
  required: Finding[];
  recommended: Finding[];
  vocab: Finding[];
  /** Features Google no longer shows a rich result for. */
  retired: SchemaRuleAssessment[];
}

export interface Finding {
  /** Stable per type and subject; used to report each finding once across pages. */
  key: string;
  type: string;
  /** Property path for required/recommended findings. */
  path?: string;
  message: string;
}

export function vocabMessage(issue: TypedVocabIssue): string {
  switch (issue.kind) {
    case 'unknown_type':
      return `unknown type "${issue.schema_type}"${issue.suggestion ? ` (did you mean "${issue.suggestion}"?)` : ''}`;
    case 'unknown_property':
      return `unknown property "${issue.property}"${issue.suggestion ? ` (did you mean "${issue.suggestion}"?)` : ''}`;
    case 'invalid_property_domain':
      return `property "${issue.property}" does not belong on ${issue.schema_type} (expected on ${issue.expected_domain})`;
    case 'invalid_range':
      return `property "${issue.property}" has a value of the wrong kind (expected ${issue.expected})`;
  }
}

/** What a context-dependent feature depends on; the default says only that the page decides. */
const CONTEXT: Record<string, string> = {
  merchant_listing: 'the page is a merchant listing',
  item_list: 'the list is shown as a carousel',
  course_list: 'the list is shown as a carousel',
};

/** Features whose requirements depend on the page: say what they depend on in the message. */
const contextNote = (assessment: SchemaRuleAssessment) =>
  assessment.availability === 'context_dependent'
    ? ` (applies if ${CONTEXT[assessment.feature] ?? 'the page matches the feature'})`
    : '';

/** `"a"`, or `one of "a", "b"` for alternatives written as `a | b`. */
const requiredSubject = (path: string) => {
  const options = path.split(' | ');
  const quoted = options.map((option) => `"${option}"`).join(', ');
  return options.length > 1 ? `one of ${quoted}` : quoted;
};

export function nodeFindings(node: NodeAssessment): NodeFindings {
  const findings: NodeFindings = { required: [], recommended: [], vocab: [], retired: [] };
  for (const assessment of node.assessments) {
    const type = assessment.schema_type;
    for (const path of assessment.missing_required ?? []) {
      findings.required.push({
        key: `required:${type}:${assessment.feature}:${path}`,
        type,
        path,
        message: `${type}: Google shows no ${assessment.feature.replace(/_/g, ' ')} rich result without ${requiredSubject(path)}${contextNote(assessment)}`,
      });
    }
    for (const path of assessment.missing_recommended ?? []) {
      findings.recommended.push({
        key: `recommended:${type}:${assessment.feature}:${path}`,
        type,
        path,
        message: `${type} is missing recommended field "${path}"`,
      });
    }
    if (assessment.availability === 'retired') findings.retired.push(assessment);
  }
  for (const issue of node.vocab_issues) {
    findings.vocab.push({
      key: `vocab:${issue.schema_type}:${issue.kind}:${'property' in issue ? issue.property : issue.schema_type}`,
      type: issue.schema_type,
      message: `${issue.schema_type}: ${vocabMessage(issue)}`,
    });
  }
  return findings;
}

export function retiredMessage(assessment: SchemaRuleAssessment): string {
  return `${assessment.schema_type}: Google no longer shows a rich result for ${assessment.feature.replace(/_/g, ' ')}; the markup stays valid schema.org`;
}

export function duplicateMessage(type: string, count: number): string {
  return `${type} appears in ${count} separate JSON-LD blocks on one page — merge them or reference one from the other`;
}

/**
 * The items of a JSON-LD document in the order web-checks numbers its nodes: a single item, an
 * array of items, or a `@graph` (also inside such an array). Nulls and non-objects carry no node.
 */
export function flattenItems(data: unknown): Record<string, any>[] {
  return (Array.isArray(data) ? data : [data])
    .flatMap((entry: any) => (Array.isArray(entry?.['@graph']) ? entry['@graph'] : [entry]))
    .filter((item): item is Record<string, any> => typeof item === 'object' && item !== null && !Array.isArray(item));
}

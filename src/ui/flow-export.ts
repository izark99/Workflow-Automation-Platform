import { exportFlow } from '../engine/flow-io/export';
import type { FlowDefinition } from '../engine/flow/types';
import { download } from './download';

export interface FlowFile {
  fileName: string;
  text: string;
}

/**
 * The file of one version (SPEC 20.2). The caller picks the definition: the version as it is saved (the Versions screen) or the
 * canvas as it is now (the builder, saved or not). Nothing is checked: a draft that is not finished is exported as it is.
 */
export function flowFile(flowName: string, versionNo: number, definition: unknown): FlowFile {
  const { text, fileName } = exportFlow(definition as FlowDefinition, flowName, versionNo);
  return { fileName, text };
}

/** Makes the file in the browser and downloads it. Returns the file name for the toast. */
export function downloadFlowFile(flowName: string, versionNo: number, definition: unknown): string {
  const { text, fileName } = flowFile(flowName, versionNo, definition);
  download(fileName, 'application/json', new TextEncoder().encode(text));
  return fileName;
}

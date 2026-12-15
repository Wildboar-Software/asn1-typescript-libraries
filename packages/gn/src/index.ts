export {
    EDIPartyName,
    type EDIPartyNameJSON,
} from "./lib/EDIPartyName.ta.mjs";
export {
    _decode_EDIPartyName,
    _encode_EDIPartyName,
    _extension_additions_list_spec_for_EDIPartyName,
    _root_component_type_list_1_spec_for_EDIPartyName,
    _root_component_type_list_2_spec_for_EDIPartyName,
} from "./lib/EDIPartyName.ta.mjs";
export {
    type GeneralName,
    _decode_GeneralName,
    _encode_GeneralName,
} from "./lib/GeneralName.ta.mjs";
export {
    type GeneralNames,
    _decode_GeneralNames,
    _encode_GeneralNames,
} from "./lib/GeneralNames.ta.mjs";
export { GeneralNameTrie } from "./lib/GeneralNameTrie.mjs";
export { compareElements } from "./lib/compareElements.mjs";
export type { GeneralNameTrieLimits } from "./lib/GeneralNameTrie.mjs";
export type {
    UnboundedDirectoryString,
    UnboundedDirectoryStringJSON,
} from "./lib/UnboundedDirectoryString.ta.mjs";
export {
    _decode_UnboundedDirectoryString,
    _encode_UnboundedDirectoryString,
} from "./lib/UnboundedDirectoryString.ta.mjs";
export { compareGeneralName, type GeneralNameComparisonOptions } from "./lib/compareGeneralName.mjs";
export { compareGeneralNames } from "./lib/compareGeneralNames.mjs";
export type {
    PermanentIdentifierComparisonOptions,
    PermanentIdentifierContext,
} from "./lib/permanentIdentifierMatching.mjs";
export { normalizeConstraintBase } from "./lib/normalizeConstraintBase.mjs";
export type { MTANameJER } from "./lib/mtaName.mjs";
export { generalNameFromString } from "./lib/generalNameFromString.mjs";
export { generalNameToASN1String } from "./lib/generalNameToASN1String.mjs";
export {
    generalNameFromJSON,
    generalNameFromJER,
    generalNameToJER,
    generalNameToJSON,
    type GeneralNameJER,
    type GeneralNameJSON,
} from "./lib/generalNameToJSON.mjs";
export type { GeneralNameJEROptions, JEROctetEncoding } from "./lib/jerOctets.mjs";
export { generalNameToKey, type GeneralNameKeyOptions } from "./lib/generalNameToKey.mjs";
export type { OtherNameJERDiagnostic } from "./lib/otherNameToJER.mjs";
export type { StringifyAttributeTypeAndValue } from "@wildboar/dn";
export { generalNameToString } from "./lib/generalNameToString.mjs";
export { getGeneralNameEncodedLength } from "./lib/getGeneralNameEncodedLength.mjs";

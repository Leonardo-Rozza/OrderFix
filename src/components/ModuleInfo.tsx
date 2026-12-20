import { InfoPopover } from './InfoPopover';
import { MODULE_INFO, type ModuleKey } from '../config/moduleInfo';

export const ModuleInfo = ({ module }: { module: ModuleKey }) => (
  <InfoPopover label="¿Qué incluye?" title={MODULE_INFO[module].title}>{MODULE_INFO[module].text}</InfoPopover>
);

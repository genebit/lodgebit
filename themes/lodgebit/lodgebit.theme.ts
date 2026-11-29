// The lodgebit theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in lodgebit.settings.json and the generated lodgebit.settings.ts;
// change them with `astryx experimental theme editor set lodgebit ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {lodgebitSettings} from './lodgebit.settings';

export const lodgebitTheme = defineTheme({
  extends: lodgebitSettings,
  name: 'lodgebit',
});

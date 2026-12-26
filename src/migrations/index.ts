import * as migration_20260917_221015_initial from './20260917_221015_initial';
import * as migration_20260918_091644_pricing_and_case_study_structure from './20260918_091644_pricing_and_case_study_structure';
import * as migration_20260918_192520_free_marketing_audit from './20260918_192520_free_marketing_audit';
import * as migration_20260918_214839_stage3_and_maintenance from './20260918_214839_stage3_and_maintenance';
import * as migration_20260919_030446_stage4_fields from './20260919_030446_stage4_fields';
import * as migration_20260919_071342_ga_measurement_id from './20260919_071342_ga_measurement_id';
import * as migration_20260919_075104_blog_projects_leads from './20260919_075104_blog_projects_leads';
import * as migration_20260919_105034_scheduled_emails from './20260919_105034_scheduled_emails';
import * as migration_20260919_152320_site_theme from './20260919_152320_site_theme';
import * as migration_20260928_193446_quote_plan from './20260928_193446_quote_plan';
import * as migration_20260928_195733_social_links_and_email from './20260928_195733_social_links_and_email';
import * as migration_20260928_201100_floating_whatsapp_and_translation from './20260928_201100_floating_whatsapp_and_translation';
import * as migration_20260928_235141_social_account_links from './20260928_235141_social_account_links';
import * as migration_20261114_191500_update_one_off_website_pricing from './20261114_191500_update_one_off_website_pricing';
import * as migration_20261120_011500_social_media_and_website_stripe_pricing from './20261120_011500_social_media_and_website_stripe_pricing';
import * as migration_20261225_131500_christmas_theme from './20261225_131500_christmas_theme';
import * as migration_20261226_051500_auto_holiday_theme from './20261226_051500_auto_holiday_theme';

export const migrations = [
  {
    up: migration_20260917_221015_initial.up,
    down: migration_20260917_221015_initial.down,
    name: '20260917_221015_initial',
  },
  {
    up: migration_20260918_091644_pricing_and_case_study_structure.up,
    down: migration_20260918_091644_pricing_and_case_study_structure.down,
    name: '20260918_091644_pricing_and_case_study_structure',
  },
  {
    up: migration_20260918_192520_free_marketing_audit.up,
    down: migration_20260918_192520_free_marketing_audit.down,
    name: '20260918_192520_free_marketing_audit',
  },
  {
    up: migration_20260918_214839_stage3_and_maintenance.up,
    down: migration_20260918_214839_stage3_and_maintenance.down,
    name: '20260918_214839_stage3_and_maintenance',
  },
  {
    up: migration_20260919_030446_stage4_fields.up,
    down: migration_20260919_030446_stage4_fields.down,
    name: '20260919_030446_stage4_fields',
  },
  {
    up: migration_20260919_071342_ga_measurement_id.up,
    down: migration_20260919_071342_ga_measurement_id.down,
    name: '20260919_071342_ga_measurement_id',
  },
  {
    up: migration_20260919_075104_blog_projects_leads.up,
    down: migration_20260919_075104_blog_projects_leads.down,
    name: '20260919_075104_blog_projects_leads',
  },
  {
    up: migration_20260919_105034_scheduled_emails.up,
    down: migration_20260919_105034_scheduled_emails.down,
    name: '20260919_105034_scheduled_emails',
  },
  {
    up: migration_20260919_152320_site_theme.up,
    down: migration_20260919_152320_site_theme.down,
    name: '20260919_152320_site_theme',
  },
  {
    up: migration_20260928_193446_quote_plan.up,
    down: migration_20260928_193446_quote_plan.down,
    name: '20260928_193446_quote_plan',
  },
  {
    up: migration_20260928_195733_social_links_and_email.up,
    down: migration_20260928_195733_social_links_and_email.down,
    name: '20260928_195733_social_links_and_email',
  },
  {
    up: migration_20260928_201100_floating_whatsapp_and_translation.up,
    down: migration_20260928_201100_floating_whatsapp_and_translation.down,
    name: '20260928_201100_floating_whatsapp_and_translation',
  },
  {
    up: migration_20260928_235141_social_account_links.up,
    down: migration_20260928_235141_social_account_links.down,
    name: '20260928_235141_social_account_links'
  },
  {
    up: migration_20261114_191500_update_one_off_website_pricing.up,
    down: migration_20261114_191500_update_one_off_website_pricing.down,
    name: '20261114_191500_update_one_off_website_pricing'
  },
  {
    up: migration_20261120_011500_social_media_and_website_stripe_pricing.up,
    down: migration_20261120_011500_social_media_and_website_stripe_pricing.down,
    name: '20261120_011500_social_media_and_website_stripe_pricing'
  },
  {
    up: migration_20261225_131500_christmas_theme.up,
    down: migration_20261225_131500_christmas_theme.down,
    name: '20261225_131500_christmas_theme'
  },
  {
    up: migration_20261226_051500_auto_holiday_theme.up,
    down: migration_20261226_051500_auto_holiday_theme.down,
    name: '20261226_051500_auto_holiday_theme'
  },
];

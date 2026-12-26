import * as migration_20261022_225531_initial from './20261022_225531_initial';
import * as migration_20261022_230749_services_and_pages from './20261022_230749_services_and_pages';
import * as migration_20261022_231142_live_preview_autosave from './20261022_231142_live_preview_autosave';
import * as migration_20261023_113531_page_image from './20261023_113531_page_image';
import * as migration_20261023_143316_remove_sustainability_page from './20261023_143316_remove_sustainability_page';
import * as migration_20261023_160929_home_global from './20261023_160929_home_global';
import * as migration_20261023_161444_remove_hero_buttons from './20261023_161444_remove_hero_buttons';
import * as migration_20261023_163326_clients from './20261023_163326_clients';
import * as migration_20261023_210736_offices from './20261023_210736_offices';
import * as migration_20261023_211829_add_client_order from './20261023_211829_add_client_order';
import * as migration_20261023_211844_drop_client_sort_order from './20261023_211844_drop_client_sort_order';
import * as migration_20261024_123343_success_stories from './20261024_123343_success_stories';
import * as migration_20261024_140836_products_page from './20261024_140836_products_page';
import * as migration_20261026_152914_cruise_sailings from './20261026_152914_cruise_sailings';
import * as migration_20261027_205726_trainers_and_port_time_zones from './20261027_205726_trainers_and_port_time_zones';
import * as migration_20261027_214735_training_sessions from './20261027_214735_training_sessions';
import * as migration_20261028_144457_chat_invitation from './20261028_144457_chat_invitation';
import * as migration_20261028_145254_chat_invitation_picks from './20261028_145254_chat_invitation_picks';
import * as migration_20261028_164728_chat_invitation_times_per_visit from './20261028_164728_chat_invitation_times_per_visit';
import * as migration_20261105_195838_media_image_name from './20261105_195838_media_image_name';
import * as migration_20261112_173857_hero_background from './20261112_173857_hero_background';
import * as migration_20261112_180120_hero_mask_and_transition_time from './20261112_180120_hero_mask_and_transition_time';
import * as migration_20261112_191539_home_sections from './20261112_191539_home_sections';
import * as migration_20261112_211746_pages_services_key from './20261112_211746_pages_services_key';
import * as migration_20261112_223616_media_content_box from './20261112_223616_media_content_box';
import * as migration_20261112_225948_measure_remaining_media from './20261112_225948_measure_remaining_media';
import * as migration_20261113_001235_training_planner_data from './20261113_001235_training_planner_data';
import * as migration_20261113_003411_training_plan from './20261113_003411_training_plan';
import * as migration_20261123_151610_training_preferences from './20261123_151610_training_preferences';
import * as migration_20261123_170118_trainer_role_and_canceled from './20261123_170118_trainer_role_and_canceled';
import * as migration_20261123_171817_travel_rates from './20261123_171817_travel_rates';
import * as migration_20261123_172427_session_travel from './20261123_172427_session_travel';
import * as migration_20261123_173851_session_estimate from './20261123_173851_session_estimate';
import * as migration_20261123_182933_estimate_sources from './20261123_182933_estimate_sources';
import * as migration_20261123_192214_return_airport from './20261123_192214_return_airport';
import * as migration_20261124_120131_user_first_last_name from './20261124_120131_user_first_last_name';
import * as migration_20261125_114540_hero_buttons from './20261125_114540_hero_buttons';
import * as migration_20261125_142931_home_process from './20261125_142931_home_process';
import * as migration_20261125_154104_home_spotlight from './20261125_154104_home_spotlight';
import * as migration_20261125_161747_featured_carousel from './20261125_161747_featured_carousel';
import * as migration_20261125_175729_home_section_colors from './20261125_175729_home_section_colors';
import * as migration_20261125_200201_home_section_intros from './20261125_200201_home_section_intros';
import * as migration_20261125_205950_remove_hero_about_link from './20261125_205950_remove_hero_about_link';
import * as migration_20261201_205158_product_ai_instructions from './20261201_205158_product_ai_instructions';
import * as migration_20261210_202324_product_seo_ai_instructions from './20261210_202324_product_seo_ai_instructions';
import * as migration_20261214_000533_story_summary_rich_text from './20261214_000533_story_summary_rich_text';
import * as migration_20261218_125222_trainer_color from './20261218_125222_trainer_color';
import * as migration_20261221_173410_users_profile from './20261221_173410_users_profile';
import * as migration_20261221_222358_roles_employee_supervisor from './20261221_222358_roles_employee_supervisor';
import * as migration_20261221_223317_training_plans_per_user from './20261221_223317_training_plans_per_user';
import * as migration_20261222_163108_receipts from './20261222_163108_receipts';
import * as migration_20261222_164813_expense_reports from './20261222_164813_expense_reports';
import * as migration_20261222_165921_expense_workflow from './20261222_165921_expense_workflow';
import * as migration_20261222_173948_expense_items from './20261222_173948_expense_items';
import * as migration_20261222_181125_expense_policy from './20261222_181125_expense_policy';
import * as migration_20261222_201454_expense_over_estimate from './20261222_201454_expense_over_estimate';
import * as migration_20261223_131205_expense_details from './20261223_131205_expense_details';
import * as migration_20261223_202751_expense_emails from './20261223_202751_expense_emails';
import * as migration_20261225_163935_product_concepts from './20261225_163935_product_concepts';
import * as migration_20261225_165800_concept_discovery from './20261225_165800_concept_discovery';
import * as migration_20261225_171528_concept_specification from './20261225_171528_concept_specification';
import * as migration_20261225_173444_concept_pictures from './20261225_173444_concept_pictures';
import * as migration_20261226_111613_concept_rich_answers from './20261226_111613_concept_rich_answers';
import * as migration_20261226_121028_ai_instructions from './20261226_121028_ai_instructions';

export const migrations = [
  {
    up: migration_20261022_225531_initial.up,
    down: migration_20261022_225531_initial.down,
    name: '20261022_225531_initial',
  },
  {
    up: migration_20261022_230749_services_and_pages.up,
    down: migration_20261022_230749_services_and_pages.down,
    name: '20261022_230749_services_and_pages',
  },
  {
    up: migration_20261022_231142_live_preview_autosave.up,
    down: migration_20261022_231142_live_preview_autosave.down,
    name: '20261022_231142_live_preview_autosave',
  },
  {
    up: migration_20261023_113531_page_image.up,
    down: migration_20261023_113531_page_image.down,
    name: '20261023_113531_page_image',
  },
  {
    up: migration_20261023_143316_remove_sustainability_page.up,
    down: migration_20261023_143316_remove_sustainability_page.down,
    name: '20261023_143316_remove_sustainability_page',
  },
  {
    up: migration_20261023_160929_home_global.up,
    down: migration_20261023_160929_home_global.down,
    name: '20261023_160929_home_global',
  },
  {
    up: migration_20261023_161444_remove_hero_buttons.up,
    down: migration_20261023_161444_remove_hero_buttons.down,
    name: '20261023_161444_remove_hero_buttons',
  },
  {
    up: migration_20261023_163326_clients.up,
    down: migration_20261023_163326_clients.down,
    name: '20261023_163326_clients',
  },
  {
    up: migration_20261023_210736_offices.up,
    down: migration_20261023_210736_offices.down,
    name: '20261023_210736_offices',
  },
  {
    up: migration_20261023_211829_add_client_order.up,
    down: migration_20261023_211829_add_client_order.down,
    name: '20261023_211829_add_client_order',
  },
  {
    up: migration_20261023_211844_drop_client_sort_order.up,
    down: migration_20261023_211844_drop_client_sort_order.down,
    name: '20261023_211844_drop_client_sort_order',
  },
  {
    up: migration_20261024_123343_success_stories.up,
    down: migration_20261024_123343_success_stories.down,
    name: '20261024_123343_success_stories',
  },
  {
    up: migration_20261024_140836_products_page.up,
    down: migration_20261024_140836_products_page.down,
    name: '20261024_140836_products_page',
  },
  {
    up: migration_20261026_152914_cruise_sailings.up,
    down: migration_20261026_152914_cruise_sailings.down,
    name: '20261026_152914_cruise_sailings',
  },
  {
    up: migration_20261027_205726_trainers_and_port_time_zones.up,
    down: migration_20261027_205726_trainers_and_port_time_zones.down,
    name: '20261027_205726_trainers_and_port_time_zones',
  },
  {
    up: migration_20261027_214735_training_sessions.up,
    down: migration_20261027_214735_training_sessions.down,
    name: '20261027_214735_training_sessions',
  },
  {
    up: migration_20261028_144457_chat_invitation.up,
    down: migration_20261028_144457_chat_invitation.down,
    name: '20261028_144457_chat_invitation',
  },
  {
    up: migration_20261028_145254_chat_invitation_picks.up,
    down: migration_20261028_145254_chat_invitation_picks.down,
    name: '20261028_145254_chat_invitation_picks',
  },
  {
    up: migration_20261028_164728_chat_invitation_times_per_visit.up,
    down: migration_20261028_164728_chat_invitation_times_per_visit.down,
    name: '20261028_164728_chat_invitation_times_per_visit',
  },
  {
    up: migration_20261105_195838_media_image_name.up,
    down: migration_20261105_195838_media_image_name.down,
    name: '20261105_195838_media_image_name',
  },
  {
    up: migration_20261112_173857_hero_background.up,
    down: migration_20261112_173857_hero_background.down,
    name: '20261112_173857_hero_background',
  },
  {
    up: migration_20261112_180120_hero_mask_and_transition_time.up,
    down: migration_20261112_180120_hero_mask_and_transition_time.down,
    name: '20261112_180120_hero_mask_and_transition_time',
  },
  {
    up: migration_20261112_191539_home_sections.up,
    down: migration_20261112_191539_home_sections.down,
    name: '20261112_191539_home_sections',
  },
  {
    up: migration_20261112_211746_pages_services_key.up,
    down: migration_20261112_211746_pages_services_key.down,
    name: '20261112_211746_pages_services_key',
  },
  {
    up: migration_20261112_223616_media_content_box.up,
    down: migration_20261112_223616_media_content_box.down,
    name: '20261112_223616_media_content_box',
  },
  {
    up: migration_20261112_225948_measure_remaining_media.up,
    down: migration_20261112_225948_measure_remaining_media.down,
    name: '20261112_225948_measure_remaining_media',
  },
  {
    up: migration_20261113_001235_training_planner_data.up,
    down: migration_20261113_001235_training_planner_data.down,
    name: '20261113_001235_training_planner_data',
  },
  {
    up: migration_20261113_003411_training_plan.up,
    down: migration_20261113_003411_training_plan.down,
    name: '20261113_003411_training_plan',
  },
  {
    up: migration_20261123_151610_training_preferences.up,
    down: migration_20261123_151610_training_preferences.down,
    name: '20261123_151610_training_preferences',
  },
  {
    up: migration_20261123_170118_trainer_role_and_canceled.up,
    down: migration_20261123_170118_trainer_role_and_canceled.down,
    name: '20261123_170118_trainer_role_and_canceled',
  },
  {
    up: migration_20261123_171817_travel_rates.up,
    down: migration_20261123_171817_travel_rates.down,
    name: '20261123_171817_travel_rates',
  },
  {
    up: migration_20261123_172427_session_travel.up,
    down: migration_20261123_172427_session_travel.down,
    name: '20261123_172427_session_travel',
  },
  {
    up: migration_20261123_173851_session_estimate.up,
    down: migration_20261123_173851_session_estimate.down,
    name: '20261123_173851_session_estimate',
  },
  {
    up: migration_20261123_182933_estimate_sources.up,
    down: migration_20261123_182933_estimate_sources.down,
    name: '20261123_182933_estimate_sources',
  },
  {
    up: migration_20261123_192214_return_airport.up,
    down: migration_20261123_192214_return_airport.down,
    name: '20261123_192214_return_airport',
  },
  {
    up: migration_20261124_120131_user_first_last_name.up,
    down: migration_20261124_120131_user_first_last_name.down,
    name: '20261124_120131_user_first_last_name',
  },
  {
    up: migration_20261125_114540_hero_buttons.up,
    down: migration_20261125_114540_hero_buttons.down,
    name: '20261125_114540_hero_buttons',
  },
  {
    up: migration_20261125_142931_home_process.up,
    down: migration_20261125_142931_home_process.down,
    name: '20261125_142931_home_process',
  },
  {
    up: migration_20261125_154104_home_spotlight.up,
    down: migration_20261125_154104_home_spotlight.down,
    name: '20261125_154104_home_spotlight',
  },
  {
    up: migration_20261125_161747_featured_carousel.up,
    down: migration_20261125_161747_featured_carousel.down,
    name: '20261125_161747_featured_carousel',
  },
  {
    up: migration_20261125_175729_home_section_colors.up,
    down: migration_20261125_175729_home_section_colors.down,
    name: '20261125_175729_home_section_colors',
  },
  {
    up: migration_20261125_200201_home_section_intros.up,
    down: migration_20261125_200201_home_section_intros.down,
    name: '20261125_200201_home_section_intros',
  },
  {
    up: migration_20261125_205950_remove_hero_about_link.up,
    down: migration_20261125_205950_remove_hero_about_link.down,
    name: '20261125_205950_remove_hero_about_link',
  },
  {
    up: migration_20261201_205158_product_ai_instructions.up,
    down: migration_20261201_205158_product_ai_instructions.down,
    name: '20261201_205158_product_ai_instructions',
  },
  {
    up: migration_20261210_202324_product_seo_ai_instructions.up,
    down: migration_20261210_202324_product_seo_ai_instructions.down,
    name: '20261210_202324_product_seo_ai_instructions',
  },
  {
    up: migration_20261214_000533_story_summary_rich_text.up,
    down: migration_20261214_000533_story_summary_rich_text.down,
    name: '20261214_000533_story_summary_rich_text',
  },
  {
    up: migration_20261218_125222_trainer_color.up,
    down: migration_20261218_125222_trainer_color.down,
    name: '20261218_125222_trainer_color',
  },
  {
    up: migration_20261221_173410_users_profile.up,
    down: migration_20261221_173410_users_profile.down,
    name: '20261221_173410_users_profile',
  },
  {
    up: migration_20261221_222358_roles_employee_supervisor.up,
    down: migration_20261221_222358_roles_employee_supervisor.down,
    name: '20261221_222358_roles_employee_supervisor',
  },
  {
    up: migration_20261221_223317_training_plans_per_user.up,
    down: migration_20261221_223317_training_plans_per_user.down,
    name: '20261221_223317_training_plans_per_user',
  },
  {
    up: migration_20261222_163108_receipts.up,
    down: migration_20261222_163108_receipts.down,
    name: '20261222_163108_receipts',
  },
  {
    up: migration_20261222_164813_expense_reports.up,
    down: migration_20261222_164813_expense_reports.down,
    name: '20261222_164813_expense_reports',
  },
  {
    up: migration_20261222_165921_expense_workflow.up,
    down: migration_20261222_165921_expense_workflow.down,
    name: '20261222_165921_expense_workflow',
  },
  {
    up: migration_20261222_173948_expense_items.up,
    down: migration_20261222_173948_expense_items.down,
    name: '20261222_173948_expense_items',
  },
  {
    up: migration_20261222_181125_expense_policy.up,
    down: migration_20261222_181125_expense_policy.down,
    name: '20261222_181125_expense_policy',
  },
  {
    up: migration_20261222_201454_expense_over_estimate.up,
    down: migration_20261222_201454_expense_over_estimate.down,
    name: '20261222_201454_expense_over_estimate',
  },
  {
    up: migration_20261223_131205_expense_details.up,
    down: migration_20261223_131205_expense_details.down,
    name: '20261223_131205_expense_details',
  },
  {
    up: migration_20261223_202751_expense_emails.up,
    down: migration_20261223_202751_expense_emails.down,
    name: '20261223_202751_expense_emails',
  },
  {
    up: migration_20261225_163935_product_concepts.up,
    down: migration_20261225_163935_product_concepts.down,
    name: '20261225_163935_product_concepts',
  },
  {
    up: migration_20261225_165800_concept_discovery.up,
    down: migration_20261225_165800_concept_discovery.down,
    name: '20261225_165800_concept_discovery',
  },
  {
    up: migration_20261225_171528_concept_specification.up,
    down: migration_20261225_171528_concept_specification.down,
    name: '20261225_171528_concept_specification',
  },
  {
    up: migration_20261225_173444_concept_pictures.up,
    down: migration_20261225_173444_concept_pictures.down,
    name: '20261225_173444_concept_pictures',
  },
  {
    up: migration_20261226_111613_concept_rich_answers.up,
    down: migration_20261226_111613_concept_rich_answers.down,
    name: '20261226_111613_concept_rich_answers',
  },
  {
    up: migration_20261226_121028_ai_instructions.up,
    down: migration_20261226_121028_ai_instructions.down,
    name: '20261226_121028_ai_instructions'
  },
];

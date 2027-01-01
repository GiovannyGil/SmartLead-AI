import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { parseEnv } from '@smartlead/shared-config';
import { AppController } from './app.controller';
import { envFilePaths } from './config/env-paths';
import { PrismaModule } from './database/prisma.module';
import { RedisModule } from './database/redis.module';
import { CommonModule } from './common/common.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { BusinessesModule } from './modules/businesses/businesses.module';
import { SearchesModule } from './modules/searches/searches.module';
import { AnalysisModule } from './modules/analysis/analysis.module';
import { AiModule } from './modules/ai/ai.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { SuppressionsModule } from './modules/suppressions/suppressions.module';
import { CommunicationsModule } from './modules/communications/communications.module';
import { ProposalsModule } from './modules/proposals/proposals.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AuditModule } from './modules/audit/audit.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: envFilePaths(),
      validate: (config: Record<string, unknown>) => parseEnv(config),
    }),
    PrismaModule,
    RedisModule,
    CommonModule,
    HealthModule,
    AuthModule,
    CategoriesModule,
    BusinessesModule,
    SearchesModule,
    AnalysisModule,
    AiModule,
    SuppressionsModule,
    ContactsModule,
    CommunicationsModule,
    ProposalsModule,
    CampaignsModule,
    DashboardModule,
    SettingsModule,
    AuditModule,
  ],
  controllers: [AppController],
})
export class AppModule {}

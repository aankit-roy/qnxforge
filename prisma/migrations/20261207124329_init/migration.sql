-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "directory" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "targetArchitecture" TEXT NOT NULL,
    "projectType" TEXT NOT NULL DEFAULT 'qnx-make',
    "buildProfile" TEXT NOT NULL DEFAULT 'debug',
    "configurationJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Build" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "durationMs" INTEGER,
    "exitCode" INTEGER,
    "buildProfile" TEXT NOT NULL,
    "targetVariant" TEXT,
    "commandSummary" TEXT,
    "outputReference" TEXT,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "warningCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Build_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Diagnostic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buildId" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "rawLine" TEXT,
    "filePath" TEXT,
    "line" INTEGER,
    "column" INTEGER,
    CONSTRAINT "Diagnostic_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "Build" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConfigurationProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "targetArchitecture" TEXT NOT NULL,
    "configurationData" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AgentConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentUrl" TEXT NOT NULL DEFAULT 'http://127.0.0.1:4780',
    "status" TEXT NOT NULL DEFAULT 'disconnected',
    "qnxBasePath" TEXT,
    "toolchainVersion" TEXT,
    "lastConnectedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Project_directory_key" ON "Project"("directory");

-- CreateIndex
CREATE INDEX "Build_projectId_startedAt_idx" ON "Build"("projectId", "startedAt");

-- CreateIndex
CREATE INDEX "Diagnostic_buildId_idx" ON "Diagnostic"("buildId");

-- CreateIndex
CREATE UNIQUE INDEX "ConfigurationProfile_name_key" ON "ConfigurationProfile"("name");

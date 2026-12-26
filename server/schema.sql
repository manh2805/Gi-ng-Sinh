IF DB_ID(N'GiangSinhCuaMinh') IS NULL
BEGIN
    CREATE DATABASE [GiangSinhCuaMinh];
END;
GO
USE [GiangSinhCuaMinh];
GO

IF OBJECT_ID(N'dbo.ChristmasRound', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ChristmasRound (
        RoomId uniqueidentifier NOT NULL,
        RoundId uniqueidentifier NOT NULL,
        Score int NOT NULL CHECK (Score BETWEEN 0 AND 100),
        CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ChristmasRound PRIMARY KEY (RoomId, RoundId)
    );
END;

IF OBJECT_ID(N'dbo.ChristmasWish', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ChristmasWish (
        RoomId uniqueidentifier NOT NULL,
        WishId uniqueidentifier NOT NULL,
        Name nvarchar(32) NOT NULL,
        Message nvarchar(280) NOT NULL,
        CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ChristmasWish PRIMARY KEY (RoomId, WishId)
    );
    CREATE INDEX IX_ChristmasWish_Recent ON dbo.ChristmasWish (RoomId, CreatedAt DESC, WishId DESC);
END;

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
$connection = [System.Data.SqlClient.SqlConnection]::new($env:SQL_CONNECTION_STRING)
try {
    $connection.Open()
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 8
    $command.CommandText = 'SET NOCOUNT ON; SET XACT_ABORT ON;'
    if ($request.action -eq 'health') {
        $command.CommandText += @'

IF OBJECT_ID(N'dbo.ChristmasRound', N'U') IS NULL OR OBJECT_ID(N'dbo.ChristmasWish', N'U') IS NULL
    THROW 50001, 'Run server/schema.sql first.', 1;
SELECT 1;
'@
        [void] $command.ExecuteScalar()
        [Console]::WriteLine('{"ok":true}')
        return
    }

    $command.Parameters.Add('@room', [System.Data.SqlDbType]::UniqueIdentifier).Value = [guid] $request.room
    switch ($request.action) {
        'round' {
            $command.Parameters.Add('@id', [System.Data.SqlDbType]::UniqueIdentifier).Value = [guid] $request.id
            $command.Parameters.Add('@score', [System.Data.SqlDbType]::Int).Value = [int] $request.score
            $command.CommandText += @'

BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM dbo.ChristmasRound WITH (UPDLOCK, HOLDLOCK) WHERE RoomId = @room AND RoundId = @id)
    INSERT dbo.ChristmasRound (RoomId, RoundId, Score) VALUES (@room, @id, @score);
COMMIT TRANSACTION;
'@
        }
        'wish' {
            $command.Parameters.Add('@id', [System.Data.SqlDbType]::UniqueIdentifier).Value = [guid] $request.id
            $command.Parameters.Add('@name', [System.Data.SqlDbType]::NVarChar, 32).Value = [string] $request.name
            $command.Parameters.Add('@message', [System.Data.SqlDbType]::NVarChar, 280).Value = [string] $request.message
            $command.CommandText += @'

BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM dbo.ChristmasWish WITH (UPDLOCK, HOLDLOCK) WHERE RoomId = @room AND WishId = @id)
    INSERT dbo.ChristmasWish (RoomId, WishId, Name, Message) VALUES (@room, @id, @name, @message);
COMMIT TRANSACTION;
'@
        }
        'state' { }
        default { throw 'Unknown database operation.' }
    }
    $command.CommandText += @'

SELECT COALESCE(MAX(Score), 0), COUNT(*) FROM dbo.ChristmasRound WHERE RoomId = @room;
SELECT TOP (20) Name, Message, CreatedAt FROM dbo.ChristmasWish WHERE RoomId = @room ORDER BY CreatedAt DESC, WishId DESC;
'@
    $reader = $command.ExecuteReader()
    try {
        [void] $reader.Read()
        $best = $reader.GetInt32(0)
        $rounds = $reader.GetInt32(1)
        [void] $reader.NextResult()
        $wishes = while ($reader.Read()) {
            @{
                name = $reader.GetString(0)
                message = $reader.GetString(1)
                createdAt = [datetime]::SpecifyKind($reader.GetDateTime(2), [DateTimeKind]::Utc).ToString('o')
            }
        }
        $response = @{ best = $best; rounds = $rounds; wishes = @($wishes | Where-Object { $_ }) }
        [Console]::WriteLine(($response | ConvertTo-Json -Compress -Depth 4))
    } finally { $reader.Dispose() }
} finally { $connection.Dispose() }

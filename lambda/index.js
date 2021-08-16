const Alexa = require('ask-sdk-core');
const AWS = require('aws-sdk');

const s3 = new AWS.S3();

let audio_list = [];

const bucket_url = "https://82bebfa8-0af0-484f-b78e-afb11848b778-us-east-1.s3.amazonaws.com";
const bucketID = "82bebfa8-0af0-484f-b78e-afb11848b778-us-east-1";
let token = Math.random();
let audio_url;
let index;

const LaunchRequestHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
    },
    handle(handlerInput) {
        const speakOutput = 'Welcome to writing gym tips; You can say, Alexa, ask Writing Gym Tips to give me how to write a book';

        const reprompt = 'You can say, Alexa, ask Writing Gym Tips to give me how to write a book';

        return handlerInput.responseBuilder
            .speak(speakOutput)
            .reprompt(reprompt)
            .getResponse();
    }
};

const CheckAudioInterfaceHandler = {
    async canHandle(handlerInput) {
        const audioPlayerInterface = ((((handlerInput.requestEnvelope.context || {}).System || {}).device || {}).supportedInterfaces || {}).AudioPlayer;
        return audioPlayerInterface === undefined
    },
    handle(handlerInput) {
        return handlerInput.responseBuilder
            .speak('Sorry, this skill is not supported on this device')
            .withShouldEndSession(true)
            .getResponse();
    },
};

const AudioPlayerEventHandler = {
    canHandle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;

        return request.type === 'AudioPlayer.PlaybackStarted' ||
            request.type === 'AudioPlayer.PlaybackStopped' ||
            request.type === 'AudioPlayer.PlaybackNearlyFinished' ||
            request.type === 'AudioPlayer.PlaybackFailed';
    },
    handle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;

        switch (request.type) {

            case 'AudioPlayer.PlaybackStarted':
                token = request.token;
                return handlerInput.responseBuilder
                    .getResponse();

            case 'AudioPlayer.PlaybackFinished':
                return handlerInput.responseBuilder
                    .getResponse();

            case 'AudioPlayer.PlaybackStopped':
                return handlerInput.responseBuilder
                    .getResponse();

            case 'AudioPlayer.PlaybackNearlyFinished':

                return handlerInput.responseBuilder
                    .addAudioPlayerPlayDirective('ENQUEUE', audio_url, token, 0, null)
                    .getResponse();

            case 'AudioPlayer.PlaybackFailed':
                console.log('Playback Failed : %j', handlerInput.requestEnvelope.request.error);
                break;

            default:
                throw new Error('Should never reach here!');
        }

        return handlerInput.responseBuilder.getResponse();
    },
};

async function getAudioList() {
    let params = { Bucket: bucketID };

    return new Promise((resolve, reject) => {
        s3.listObjects(params, async function(err, data) {
            if (err) reject(err);

            await data.Contents.forEach(function(obj, index) {
                audio_list.push(obj.Key);
            })
            audio_list = await shuffle(audio_list);
            console.log("audio_list", audio_list)
            resolve(audio_list);
        })
    })
}

const PlayStreamIntentHandler = {
    async canHandle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;
        return request.type === 'IntentRequest' &&
            (request.intent.name === 'PlayStreamIntent' ||
                request.type === 'PlaybackController.PlayCommandIssued' ||
                request.intent.name === 'AMAZON.ResumeIntent' ||
                request.intent.name === 'AMAZON.LoopOnIntent' ||
                request.intent.name === 'AMAZON.RepeatIntent' ||
                request.intent.name === 'AMAZON.ShuffleOnIntent' ||
                request.intent.name === 'AMAZON.StartOverIntent'
            );
    },
    async handle(handlerInput) {

        if (audio_list.length === 0) {
            try {
                const audio_list = await getAudioList();

                index = Math.floor(Math.random() * audio_list.length);
                let randomAudio = audio_list[index];
                randomAudio = randomAudio.replace(/ /g, '+');
                audio_url = bucket_url + "/" + randomAudio;
                console.log("audio_url", audio_url);

            } catch (err) {
                console.log(err)
            }
        } else {
            index = Math.floor(Math.random() * audio_list.length);
            let randomAudio = audio_list[index];
            randomAudio = randomAudio.replace(/ /g, '+');

            audio_url = bucket_url + "/" + randomAudio;
            console.log("audio_url", audio_url);
        }

        await handlerInput.responseBuilder
            .speak(`starting ${'audio clip'}`)
            .withShouldEndSession(true)
            .addAudioPlayerPlayDirective('REPLACE_ALL', audio_url, token, 50, null);

        return handlerInput.responseBuilder
            .getResponse();
    },
};

const NextPlaybackHandler = {
    canHandle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;

        return (request.type === 'PlaybackController.NextCommandIssued' ||
            (request.type === 'IntentRequest' && request.intent.name === 'AMAZON.NextIntent'));
    },
    handle(handlerInput) {

        if (audio_list.length !== 0 || index) {
            let next_index = (index + 1) % audio_list.length;

            let next_audio = audio_list[next_index];
            next_audio = next_audio.replace(/ /g, '+');

            audio_url = bucket_url + "/" + next_audio;
            console.log("audio_url", audio_url);

            index = next_index;
        }

        handlerInput.responseBuilder
            .speak(`starting next ${'audio clip'}`)
            .withShouldEndSession(true)
            .addAudioPlayerPlayDirective('REPLACE_ALL', audio_url, token, 50, null);

        return handlerInput.responseBuilder
            .getResponse();
    },

};

const PreviousPlaybackHandler = {
    async canHandle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;

        return (request.type === 'PlaybackController.PreviousCommandIssued' ||
            (request.type === 'IntentRequest' && request.intent.name === 'AMAZON.PreviousIntent'));
    },
    handle(handlerInput) {
        let previous_index = index - 1;

        if (previous_index !== -1) {
            let previous_audio = audio_list[previous_index];
            previous_audio = previous_audio.replace(/ /g, '+');
            audio_url = bucket_url + "/" + previous_audio;
            console.log("audio_url", audio_url);

            index = previous_index;

            handlerInput.responseBuilder
                .speak(`starting previous ${'audio clip'}`)
                .withShouldEndSession(true)
                .addAudioPlayerPlayDirective('REPLACE_ALL', audio_url, token, 0, null);
        } else {
            return handlerInput.responseBuilder
                .speak('You have reached the start of the playlist')
                .addAudioPlayerStopDirective()
                .getResponse();
        }

        return handlerInput.responseBuilder
            .getResponse();
    },
};

const CancelAndStopIntentHandler = {
    canHandle(handlerInput) {
        const request = handlerInput.requestEnvelope.request;
        return request.type === 'IntentRequest' &&
            (
                request.intent.name === 'AMAZON.StopIntent' ||
                request.intent.name === 'AMAZON.PauseIntent' ||
                request.intent.name === 'AMAZON.CancelIntent' ||
                request.intent.name === 'AMAZON.LoopOffIntent' ||
                request.intent.name === 'AMAZON.ShuffleOffIntent'
            );
    },
    handle(handlerInput) {
        console.log("Audio pausing/stoping")
        handlerInput.responseBuilder
            .addAudioPlayerStopDirective()
            .getResponse;

        return handlerInput.responseBuilder
            .getResponse();
    },
};

const PlaybackStoppedIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'PlaybackController.PauseCommandIssued' ||
            handlerInput.requestEnvelope.request.type === 'AudioPlayer.PlaybackStopped';
    },
    handle(handlerInput) {
        handlerInput.responseBuilder
            .addAudioPlayerClearQueueDirective('CLEAR_ALL')
            .addAudioPlayerStopDirective();

        return handlerInput.responseBuilder
            .getResponse();
    },
};

const PlaybackStartedIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'AudioPlayer.PlaybackStarted';
    },
    handle(handlerInput) {
        handlerInput.responseBuilder
            .addAudioPlayerClearQueueDirective('CLEAR_ENQUEUED');

        return handlerInput.responseBuilder
            .getResponse();
    },
};


const HelpIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest' &&
            handlerInput.requestEnvelope.request.intent.name === 'AMAZON.HelpIntent';
    },
    handle(handlerInput) {
        const speechText = 'This skill plays audio clips for writing gym tips. To continue say: alexa, ask Writing Gym Tips to give me how to write a book';

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    },
};

const AboutIntentHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'IntentRequest' &&
            handlerInput.requestEnvelope.request.intent.name === 'AboutIntent';
    },
    handle(handlerInput) {
        const speechText = 'This skill plays audio clips for writing gym tips. To continue say: alexa, ask Writing Gym Tips to give me how to write a book.';

        return handlerInput.responseBuilder
            .speak(speechText)
            .reprompt(speechText)
            .getResponse();
    },
};



const SessionEndedRequestHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'SessionEndedRequest';
    },
    handle(handlerInput) {
        console.log(`Session ended with reason: ${handlerInput.requestEnvelope.request.reason}`);

        return handlerInput.responseBuilder
            .getResponse();
    },
};

const ExceptionEncounteredRequestHandler = {
    canHandle(handlerInput) {
        return handlerInput.requestEnvelope.request.type === 'System.ExceptionEncountered';
    },
    handle(handlerInput) {
        console.log(`Session ended with reason: ${handlerInput.requestEnvelope.request.reason}`);

        return true;
    },
};

const ErrorHandler = {
    canHandle() {
        return true;
    },
    handle(handlerInput, error) {
        console.log(`Error handled: ${error.message}`);
        console.log(handlerInput.requestEnvelope.request.type);
        return handlerInput.responseBuilder
            .getResponse();
    },
};

async function shuffle(arr) {
    var j, x, index;
    for (index = arr.length - 1; index > 0; index--) {
        j = Math.floor(Math.random() * (index + 1));
        x = arr[index];
        arr[index] = arr[j];
        arr[j] = x;
    }
    return arr;
}

const skillBuilder = Alexa.SkillBuilders.custom();

exports.handler = skillBuilder
    .addRequestHandlers(
        CheckAudioInterfaceHandler,
        LaunchRequestHandler,
        PlayStreamIntentHandler,
        NextPlaybackHandler,
        PreviousPlaybackHandler,
        PlaybackStartedIntentHandler,
        CancelAndStopIntentHandler,
        PlaybackStoppedIntentHandler,
        AboutIntentHandler,
        HelpIntentHandler,
        ExceptionEncounteredRequestHandler,
        SessionEndedRequestHandler,
        AudioPlayerEventHandler
    )
    .addErrorHandlers(ErrorHandler)
    .lambda();